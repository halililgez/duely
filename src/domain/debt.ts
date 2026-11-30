import { addMonths, shiftWeekendToMonday, toYearMonth, type IsoDate, type YearMonth } from './dates'
import { splitEvenly, sumKurus, type Kurus } from './money'

export type DebtType = 'bank_loan' | 'credit_card' | 'installment_purchase' | 'personal' | 'other'

export const DEBT_TYPE_LABELS: Record<DebtType, string> = {
  bank_loan: 'Banka kredisi',
  credit_card: 'Kredi kartı',
  installment_purchase: 'Taksitli alışveriş',
  personal: 'Kişisel borç',
  other: 'Diğer',
}

export interface Installment {
  id?: string
  /** 1'den başlar */
  seq: number
  dueDate: IsoDate
  amount: Kurus
  paidAt: IsoDate | null
  paidAmount: Kurus | null
}

export interface Debt {
  id: string
  name: string
  type: DebtType
  creditor: string | null
  principal: Kurus | null
  installmentCount: number
  installmentAmount: Kurus
  firstDueDate: IsoDate
  paymentDay: number
  shiftWeekend: boolean
  notes: string | null
  isArchived: boolean
  createdAt: string
  installments: Installment[]
}

export const MAX_INSTALLMENTS = 600

export interface ScheduleInput {
  count: number
  firstDueDate: IsoDate
  /** Sonraki taksitlerin ayın kaçında olacağı (1-31; ayda yoksa ayın son günü) */
  paymentDay: number
  shiftWeekend: boolean
  /** Esas kaynak taksit tutarıdır; toplam verilirse eşit bölünür, kalan kuruş son taksite eklenir. */
  amount: { kind: 'installment'; value: Kurus } | { kind: 'total'; value: Kurus }
  /** İlk N taksit ödenmiş olarak işaretlenir (mevcut borçları girerken). */
  paidCount?: number
}

export class ScheduleError extends RangeError {}

/** Taksit tarihi: ilk taksit kullanıcının verdiği tarih, sonrakiler ödeme gününe göre. */
export function nominalDueDate(firstDueDate: IsoDate, paymentDay: number, index: number): IsoDate {
  return index === 0 ? firstDueDate : addMonths(firstDueDate, index, paymentDay)
}

export function generateSchedule(input: ScheduleInput): Installment[] {
  const { count, firstDueDate, paymentDay, shiftWeekend, amount } = input
  const paidCount = input.paidCount ?? 0

  if (!Number.isInteger(count) || count < 1 || count > MAX_INSTALLMENTS) {
    throw new ScheduleError(`Taksit sayısı 1 ile ${MAX_INSTALLMENTS} arasında olmalı.`)
  }
  if (!Number.isInteger(paymentDay) || paymentDay < 1 || paymentDay > 31) {
    throw new ScheduleError('Ödeme günü 1 ile 31 arasında olmalı.')
  }
  if (!Number.isInteger(amount.value) || amount.value <= 0) {
    throw new ScheduleError('Tutar sıfırdan büyük olmalı.')
  }
  if (amount.kind === 'total' && amount.value < count) {
    throw new ScheduleError('Toplam tutar her taksite en az 1 kuruş düşecek kadar olmalı.')
  }
  if (!Number.isInteger(paidCount) || paidCount < 0 || paidCount > count) {
    throw new ScheduleError('Ödenmiş taksit sayısı 0 ile taksit sayısı arasında olmalı.')
  }

  const amounts =
    amount.kind === 'total'
      ? splitEvenly(amount.value, count)
      : Array<Kurus>(count).fill(amount.value)

  return amounts.map((value, index) => {
    const nominal = nominalDueDate(firstDueDate, paymentDay, index)
    const dueDate = shiftWeekend ? shiftWeekendToMonday(nominal) : nominal
    const paid = index < paidCount
    return {
      seq: index + 1,
      dueDate,
      amount: value,
      paidAt: paid ? dueDate : null,
      paidAmount: paid ? value : null,
    }
  })
}

/**
 * Plan yeniden üretildiğinde eski taksitlerin ödeme bilgisini sıra numarasına göre taşır.
 * Yeni planda karşılığı olmayan (taksit sayısı azaldıysa) eski ödemeler düşer.
 */
export function carryOverPayments(
  next: Installment[],
  previous: readonly Installment[],
): Installment[] {
  const bySeq = new Map(previous.map((i) => [i.seq, i]))
  return next.map((inst) => {
    const old = bySeq.get(inst.seq)
    if (!old?.paidAt) return inst
    return { ...inst, paidAt: old.paidAt, paidAmount: old.paidAmount ?? inst.amount }
  })
}

export type InstallmentStatus = 'paid' | 'overdue' | 'due_today' | 'upcoming'

export function installmentStatus(inst: Installment, today: IsoDate): InstallmentStatus {
  if (inst.paidAt) return 'paid'
  if (inst.dueDate < today) return 'overdue'
  if (inst.dueDate === today) return 'due_today'
  return 'upcoming'
}

export interface DebtSummary {
  /** Taksit tutarlarının toplamı */
  total: Kurus
  /** Gerçekte ödenen (paidAmount) toplamı */
  paid: Kurus
  /** Ödenmemiş taksitlerin toplamı */
  remaining: Kurus
  paidCount: number
  remainingCount: number
  overdueCount: number
  overdueAmount: Kurus
  /** Son taksitin tarihi */
  endDate: IsoDate | null
  /** Ödenmemiş en erken taksit */
  next: Installment | null
  /** 0..1, ödenen taksitlerin tutarına göre */
  progress: number
  isClosed: boolean
}

export function summarizeDebt(installments: readonly Installment[], today: IsoDate): DebtSummary {
  const sorted = [...installments].sort((a, b) => a.seq - b.seq)
  const unpaid = sorted.filter((i) => !i.paidAt)
  const paidOnes = sorted.filter((i) => i.paidAt)
  const overdue = unpaid.filter((i) => i.dueDate < today)

  const total = sumKurus(sorted.map((i) => i.amount))
  const remaining = sumKurus(unpaid.map((i) => i.amount))
  const next =
    [...unpaid].sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0))[0] ??
    null
  const endDate = sorted.reduce<IsoDate | null>(
    (max, i) => (max === null || i.dueDate > max ? i.dueDate : max),
    null,
  )

  return {
    total,
    paid: sumKurus(paidOnes.map((i) => i.paidAmount ?? i.amount)),
    remaining,
    paidCount: paidOnes.length,
    remainingCount: unpaid.length,
    overdueCount: overdue.length,
    overdueAmount: sumKurus(overdue.map((i) => i.amount)),
    endDate,
    next,
    progress: total > 0 ? (total - remaining) / total : 1,
    isClosed: sorted.length > 0 && unpaid.length === 0,
  }
}

export interface MonthInstallmentRow {
  debtId: string
  debtName: string
  installment: Installment
  status: InstallmentStatus
}

export interface MonthDebtView {
  /** Seçili ayda vadesi olan taksitler (tarih, sonra borç adı sırasıyla) */
  rows: MonthInstallmentRow[]
  total: Kurus
  /** Ödenmişlerin gerçekte ödenen tutarı */
  paid: Kurus
  /** Ödenmemişlerin tutarı */
  remaining: Kurus
  /** Yalnızca içinde bulunulan ay seçiliyken: önceki aylardan kalan ödenmemiş taksitler */
  overdue: MonthInstallmentRow[]
  overdueTotal: Kurus
}

const byDateThenName = (a: MonthInstallmentRow, b: MonthInstallmentRow) =>
  a.installment.dueDate.localeCompare(b.installment.dueDate) ||
  a.debtName.localeCompare(b.debtName, 'tr')

/** Borçların bir aydaki taksitleri; arşivlenmiş borçlar dahil edilmez. */
export function monthDebtView(
  debts: readonly Debt[],
  month: YearMonth,
  today: IsoDate,
): MonthDebtView {
  const isCurrentMonth = month === toYearMonth(today)
  const rows: MonthInstallmentRow[] = []
  const overdue: MonthInstallmentRow[] = []

  for (const debt of debts) {
    if (debt.isArchived) continue
    for (const installment of debt.installments) {
      const row = {
        debtId: debt.id,
        debtName: debt.name,
        installment,
        status: installmentStatus(installment, today),
      }
      const instMonth = toYearMonth(installment.dueDate)
      if (instMonth === month) rows.push(row)
      else if (isCurrentMonth && instMonth < month && !installment.paidAt) overdue.push(row)
    }
  }
  rows.sort(byDateThenName)
  overdue.sort(byDateThenName)

  const paidRows = rows.filter((r) => r.installment.paidAt)
  const unpaidRows = rows.filter((r) => !r.installment.paidAt)
  return {
    rows,
    total: sumKurus(rows.map((r) => r.installment.amount)),
    paid: sumKurus(paidRows.map((r) => r.installment.paidAmount ?? r.installment.amount)),
    remaining: sumKurus(unpaidRows.map((r) => r.installment.amount)),
    overdue,
    overdueTotal: sumKurus(overdue.map((r) => r.installment.amount)),
  }
}
