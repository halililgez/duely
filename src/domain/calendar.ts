import {
  buildOccurrences,
  type CashflowItem,
  type Category,
  type KindTotals,
  type Occurrence,
  type OccurrenceRecord,
} from './cashflow'
import { addDays, toYearMonth, type IsoDate, type YearMonth } from './dates'
import type { Debt, Installment } from './debt'
import { sumKurus, type Kurus } from './money'

/** Taksit ya da gelir-gider tekrarı: takvimdeki tek bir ödeme/tahsilat kalemi. */
export interface CalendarEntry {
  /** 'inst:<taksit id>' | 'cf:<kalem id>|<asıl tarih>' */
  key: string
  source: 'installment' | 'cashflow'
  direction: 'in' | 'out'
  title: string
  dueDate: IsoDate
  /** Beklenen tutar */
  amount: Kurus
  settledAt: IsoDate | null
  /** Taksitte paidAmount ?? amount; gelir-giderde amount (gerçekleştiyse) */
  settledAmount: Kurus | null
  debtId?: string
  installment?: Installment
  occurrence?: Occurrence
}

export interface MonthBalance {
  income: KindTotals
  expense: KindTotals
  installments: KindTotals
  /** Beklenen gelir − beklenen gider − beklenen taksit */
  leftover: Kurus
  /** Yalnızca içinde bulunulan ay seçiliyken: önceki aylardan ödenmemiş çıkışların toplamı */
  overdueBefore: Kurus
}

function installmentEntry(debt: Debt, inst: Installment): CalendarEntry {
  return {
    key: `inst:${inst.id ?? `${debt.id}#${inst.seq}`}`,
    source: 'installment',
    direction: 'out',
    title: debt.name,
    dueDate: inst.dueDate,
    amount: inst.amount,
    settledAt: inst.paidAt,
    settledAmount: inst.paidAt ? (inst.paidAmount ?? inst.amount) : null,
    debtId: debt.id,
    installment: inst,
  }
}

function occurrenceEntry(o: Occurrence): CalendarEntry {
  return {
    key: `cf:${o.item.id}|${o.originalDate}`,
    source: 'cashflow',
    direction: o.item.kind === 'income' ? 'in' : 'out',
    title: o.item.name,
    dueDate: o.dueDate,
    amount: o.amount,
    settledAt: o.completedAt,
    settledAmount: o.completedAt ? o.amount : null,
    occurrence: o,
  }
}

/**
 * Taksitleri ve gelir-gider tekrarlarını [from, to] aralığında tek listede birleştirir.
 * Arşivlenmiş borçlar ve atlanan tekrarlar dahil edilmez. Sıra: tarih, sonra başlık.
 */
export function buildCalendar(
  debts: readonly Debt[],
  items: readonly CashflowItem[],
  records: readonly OccurrenceRecord[],
  from: IsoDate,
  to: IsoDate,
): CalendarEntry[] {
  const entries: CalendarEntry[] = []
  for (const debt of debts) {
    if (debt.isArchived) continue
    for (const inst of debt.installments) {
      if (inst.dueDate >= from && inst.dueDate <= to) entries.push(installmentEntry(debt, inst))
    }
  }
  for (const o of buildOccurrences(items, records, from, to)) entries.push(occurrenceEntry(o))

  return entries.sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title, 'tr'),
  )
}

function totals(entries: readonly CalendarEntry[]): KindTotals {
  const expected = sumKurus(entries.map((e) => e.amount))
  const done = sumKurus(entries.map((e) => e.settledAmount ?? 0))
  return {
    expected,
    done,
    remaining: sumKurus(entries.filter((e) => !e.settledAt).map((e) => e.amount)),
  }
}

export function monthBalance(
  entries: readonly CalendarEntry[],
  month: YearMonth,
  today: IsoDate,
): MonthBalance {
  const inMonth = entries.filter((e) => toYearMonth(e.dueDate) === month)
  const income = totals(inMonth.filter((e) => e.direction === 'in'))
  const expense = totals(inMonth.filter((e) => e.source === 'cashflow' && e.direction === 'out'))
  const installments = totals(inMonth.filter((e) => e.source === 'installment'))

  const overdueBefore =
    month === toYearMonth(today)
      ? sumKurus(
          entries
            .filter((e) => e.direction === 'out' && !e.settledAt && toYearMonth(e.dueDate) < month)
            .map((e) => e.amount),
        )
      : 0

  return {
    income,
    expense,
    installments,
    leftover: income.expected - expense.expected - installments.expected,
    overdueBefore,
  }
}

/**
 * Bugünden başlayarak `days` gün içinde vadesi gelen, ödenmemiş çıkışlar (tarih sırasıyla).
 * `keep` içindeki anahtarlar ödenmiş olsa da listede kalır (ekranda yeni işaretlenen satır geri alınabilsin).
 */
export function upcomingPayments(
  entries: readonly CalendarEntry[],
  today: IsoDate,
  days = 7,
  keep: ReadonlySet<string> = new Set(),
): CalendarEntry[] {
  const last = addDays(today, days - 1)
  return entries.filter(
    (e) =>
      e.direction === 'out' &&
      (!e.settledAt || keep.has(e.key)) &&
      e.dueDate >= today &&
      e.dueDate <= last,
  )
}

const SALARY_CATEGORY = 'maaş'

/** Adı "Maaş" olan (büyük/küçük harf ve kenar boşluğu duyarsız) gelir kategorileri. */
export function salaryCategoryIds(categories: readonly Category[]): Set<string> {
  return new Set(
    categories
      .filter(
        (c) => c.kind !== 'expense' && c.name.trim().toLocaleLowerCase('tr') === SALARY_CATEGORY,
      )
      .map((c) => c.id),
  )
}

/** Bugünden sonraki (bugün hariç) ilk alınmamış maaş tekrarının tarihi; yoksa null. */
export function nextPayday(
  entries: readonly CalendarEntry[],
  today: IsoDate,
  salaryCategoryIds: ReadonlySet<string>,
): IsoDate | null {
  const categoryId = (e: CalendarEntry) => e.occurrence?.item.categoryId
  const hit = entries.find(
    (e) =>
      e.source === 'cashflow' &&
      e.direction === 'in' &&
      !e.settledAt &&
      e.dueDate > today &&
      salaryCategoryIds.has(categoryId(e) ?? ''),
  )
  return hit?.dueDate ?? null
}

/**
 * `end` gününden önce (hariç) vadesi gelen ödenmemiş çıkışlar; geçmiş vadeliler dahil.
 * `keep` içindeki anahtarlar ödenmiş olsa da listede kalır.
 */
export function dueBefore(
  entries: readonly CalendarEntry[],
  end: IsoDate,
  keep: ReadonlySet<string> = new Set(),
): CalendarEntry[] {
  return entries.filter(
    (e) => e.direction === 'out' && (!e.settledAt || keep.has(e.key)) && e.dueDate < end,
  )
}
