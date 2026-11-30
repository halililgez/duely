import { supabase } from './supabase'
import { DataError } from './errors'
import { toDbAmount, toKurus, type Kurus } from '@/domain/money'
import type { IsoDate } from '@/domain/dates'
import type { CashflowItem, CashflowKind, OccurrenceRecord } from '@/domain/cashflow'
import type { Frequency } from '@/domain/recurrence'

interface ItemRow {
  id: string
  kind: CashflowKind
  name: string
  amount: string | number
  category_id: string | null
  frequency: Frequency
  interval: number
  day_of_month: number | null
  day_of_week: number | null
  month_of_year: number | null
  start_date: string
  end_date: string | null
  is_active: boolean
  notes: string | null
}

interface OccurrenceRow {
  id: string
  item_id: string
  original_date: string
  amount: string | number | null
  due_date: string | null
  completed_at: string | null
  is_skipped: boolean
}

const ITEM_COLUMNS =
  'id, kind, name, amount, category_id, frequency, interval, day_of_month, day_of_week, month_of_year, start_date, end_date, is_active, notes'
const OCC_COLUMNS = 'id, item_id, original_date, amount, due_date, completed_at, is_skipped'

function mapItem(r: ItemRow): CashflowItem {
  return {
    id: r.id,
    kind: r.kind,
    name: r.name,
    amount: toKurus(r.amount),
    categoryId: r.category_id,
    rule: {
      frequency: r.frequency,
      interval: r.interval,
      startDate: r.start_date,
      endDate: r.end_date,
      dayOfMonth: r.day_of_month,
      dayOfWeek: r.day_of_week,
      monthOfYear: r.month_of_year,
    },
    isActive: r.is_active,
    notes: r.notes,
  }
}

function mapOccurrence(r: OccurrenceRow): OccurrenceRecord {
  return {
    id: r.id,
    itemId: r.item_id,
    originalDate: r.original_date,
    amount: r.amount === null ? null : toKurus(r.amount),
    dueDate: r.due_date,
    completedAt: r.completed_at,
    isSkipped: r.is_skipped,
  }
}

export async function fetchCashflow(): Promise<{
  items: CashflowItem[]
  records: OccurrenceRecord[]
}> {
  const [items, records] = await Promise.all([
    supabase.from('cashflow_items').select(ITEM_COLUMNS).order('created_at'),
    supabase.from('cashflow_occurrences').select(OCC_COLUMNS),
  ])
  if (items.error) throw new DataError('Gelir-gider kayıtları yüklenemedi', items.error)
  if (records.error) throw new DataError('Gelir-gider kayıtları yüklenemedi', records.error)
  return {
    items: (items.data as ItemRow[]).map(mapItem),
    records: (records.data as OccurrenceRow[]).map(mapOccurrence),
  }
}

export type CashflowItemDraft = Omit<CashflowItem, 'id'> & { id?: string }

export async function saveCashflowItem(draft: CashflowItemDraft): Promise<CashflowItem> {
  const { rule } = draft
  // Kurala ait olmayan alanlar null'lanır ki eski değerler kalmasın.
  const row = {
    kind: draft.kind,
    name: draft.name.trim(),
    amount: toDbAmount(draft.amount),
    category_id: draft.categoryId,
    frequency: rule.frequency,
    interval: rule.frequency === 'once' ? 1 : rule.interval,
    day_of_month:
      rule.frequency === 'monthly' || rule.frequency === 'yearly'
        ? (rule.dayOfMonth ?? null)
        : null,
    day_of_week: rule.frequency === 'weekly' ? (rule.dayOfWeek ?? null) : null,
    month_of_year: rule.frequency === 'yearly' ? (rule.monthOfYear ?? null) : null,
    start_date: rule.startDate,
    end_date: rule.frequency === 'once' ? null : rule.endDate,
    is_active: draft.isActive,
    notes: draft.notes?.trim() || null,
  }
  const query = draft.id
    ? supabase.from('cashflow_items').update(row).eq('id', draft.id)
    : supabase.from('cashflow_items').insert(row)
  const { data, error } = await query.select(ITEM_COLUMNS).single()
  if (error) throw new DataError('Kayıt kaydedilemedi', error)
  return mapItem(data as ItemRow)
}

export async function deleteCashflowItem(id: string): Promise<void> {
  const { error } = await supabase.from('cashflow_items').delete().eq('id', id)
  if (error) throw new DataError('Kayıt silinemedi', error)
}

export interface OccurrencePatch {
  amount: Kurus | null
  dueDate: IsoDate | null
  completedAt: IsoDate | null
  isSkipped: boolean
}

/** Bir tekrarın durumunu yazar (yoksa oluşturur). */
export async function upsertOccurrence(
  itemId: string,
  originalDate: IsoDate,
  patch: OccurrencePatch,
): Promise<OccurrenceRecord> {
  const { data, error } = await supabase
    .from('cashflow_occurrences')
    .upsert(
      {
        item_id: itemId,
        original_date: originalDate,
        amount: patch.amount === null ? null : toDbAmount(patch.amount),
        due_date: patch.dueDate,
        completed_at: patch.completedAt,
        is_skipped: patch.isSkipped,
      },
      { onConflict: 'item_id,original_date' },
    )
    .select(OCC_COLUMNS)
    .single()
  if (error) throw new DataError('Kayıt güncellenemedi', error)
  return mapOccurrence(data as OccurrenceRow)
}

/** Override'ı kalmamış kaydı tamamen siler (tablo şişmesin). */
export async function deleteOccurrence(id: string): Promise<void> {
  const { error } = await supabase.from('cashflow_occurrences').delete().eq('id', id)
  if (error) throw new DataError('Kayıt güncellenemedi', error)
}
