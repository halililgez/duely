import { addDays, type IsoDate } from './dates'
import { sumKurus, type Kurus } from './money'
import { expandOccurrences, type RecurrenceRule } from './recurrence'

export type CashflowKind = 'income' | 'expense'
export type CategoryKind = CashflowKind | 'both'

export interface Category {
  id: string
  name: string
  color: string
  kind: CategoryKind
  sortOrder: number
}

export interface CashflowItem {
  id: string
  kind: CashflowKind
  name: string
  amount: Kurus
  categoryId: string | null
  rule: RecurrenceRule
  isActive: boolean
  notes: string | null
}

/** Tek bir tekrar için kaydedilmiş durum/override. Tekrarlar sanaldır; yalnızca bunlar saklanır. */
export interface OccurrenceRecord {
  id: string
  itemId: string
  /** Kuralın ürettiği asıl tarih (anahtar) */
  originalDate: IsoDate
  amount: Kurus | null
  dueDate: IsoDate | null
  completedAt: IsoDate | null
  isSkipped: boolean
}

export interface Occurrence {
  item: CashflowItem
  originalDate: IsoDate
  /** Override varsa o, yoksa asıl tarih */
  dueDate: IsoDate
  amount: Kurus
  completedAt: IsoDate | null
  isSkipped: boolean
  record: OccurrenceRecord | null
}

/** Tarihi elle kaydırılmış tekrarları yakalamak için aralığın her iki yanına eklenen pay. */
const OVERRIDE_MARGIN_DAYS = 62

/**
 * Kalemlerin [from, to] aralığına düşen tekrarlarını, kayıtlı override'larla birleştirerek üretir.
 * - Pasif kalemler yeni tekrar üretmez; yalnızca gerçekleşmiş (completed) kayıtları görünür.
 * - Kural değiştiği için artık üretilmeyen ama gerçekleşmiş kayıtlar da (geçmiş) korunur.
 * - Atlanan tekrarlar varsayılan olarak dönmez.
 */
export function buildOccurrences(
  items: readonly CashflowItem[],
  records: readonly OccurrenceRecord[],
  from: IsoDate,
  to: IsoDate,
  options: { includeSkipped?: boolean } = {},
): Occurrence[] {
  const recordsByItem = new Map<string, Map<IsoDate, OccurrenceRecord>>()
  for (const r of records) {
    let map = recordsByItem.get(r.itemId)
    if (!map) recordsByItem.set(r.itemId, (map = new Map()))
    map.set(r.originalDate, r)
  }

  const wideFrom = addDays(from, -OVERRIDE_MARGIN_DAYS)
  const wideTo = addDays(to, OVERRIDE_MARGIN_DAYS)
  const result: Occurrence[] = []

  for (const item of items) {
    const itemRecords = recordsByItem.get(item.id) ?? new Map<IsoDate, OccurrenceRecord>()
    const originals = new Set(item.isActive ? expandOccurrences(item.rule, wideFrom, wideTo) : [])
    for (const [date, record] of itemRecords) {
      if (record.completedAt && !originals.has(date)) originals.add(date)
    }

    for (const originalDate of originals) {
      const record = itemRecords.get(originalDate) ?? null
      const occurrence: Occurrence = {
        item,
        originalDate,
        dueDate: record?.dueDate ?? originalDate,
        amount: record?.amount ?? item.amount,
        completedAt: record?.completedAt ?? null,
        isSkipped: record?.isSkipped ?? false,
        record,
      }
      if (occurrence.dueDate < from || occurrence.dueDate > to) continue
      if (occurrence.isSkipped && !options.includeSkipped) continue
      result.push(occurrence)
    }
  }

  return result.sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.item.name.localeCompare(b.item.name, 'tr'),
  )
}

export type OccurrenceStatus = 'done' | 'skipped' | 'overdue' | 'due_today' | 'upcoming'

export function occurrenceStatus(o: Occurrence, today: IsoDate): OccurrenceStatus {
  if (o.completedAt) return 'done'
  if (o.isSkipped) return 'skipped'
  if (o.dueDate < today) return 'overdue'
  if (o.dueDate === today) return 'due_today'
  return 'upcoming'
}

export interface KindTotals {
  /** Atlananlar hariç beklenen toplam */
  expected: Kurus
  /** Gerçekleşen (alındı/ödendi) */
  done: Kurus
  /** Henüz gerçekleşmemiş */
  remaining: Kurus
}

export interface CashflowSummary {
  income: KindTotals
  expense: KindTotals
  /** Beklenen gelir - beklenen gider */
  net: Kurus
}

export function summarizeCashflow(occurrences: readonly Occurrence[]): CashflowSummary {
  const totals = (kind: CashflowKind): KindTotals => {
    const list = occurrences.filter((o) => o.item.kind === kind && !o.isSkipped)
    const done = sumKurus(list.filter((o) => o.completedAt).map((o) => o.amount))
    const expected = sumKurus(list.map((o) => o.amount))
    return { expected, done, remaining: expected - done }
  }
  const income = totals('income')
  const expense = totals('expense')
  return { income, expense, net: income.expected - expense.expected }
}
