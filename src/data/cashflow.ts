import { db, newId, type ItemRecord } from './db'
import { DataError } from './errors'
import { assertRow } from './schema'
import type { Kurus } from '@/domain/money'
import type { IsoDate } from '@/domain/dates'
import type { CashflowItem, OccurrenceRecord } from '@/domain/cashflow'

// oxlint-disable-next-line no-unused-vars
const toItem = ({ createdAt: _, ...item }: ItemRecord): CashflowItem => item

export async function fetchCashflow(): Promise<{
  items: CashflowItem[]
  records: OccurrenceRecord[]
}> {
  try {
    const [items, records] = await db.transaction('r', db.items, db.occurrences, () =>
      Promise.all([db.items.toArray(), db.occurrences.toArray()]),
    )
    items.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    return { items: items.map(toItem), records }
  } catch (e) {
    throw new DataError('Gelir-gider kayıtları yüklenemedi', e)
  }
}

export type CashflowItemDraft = Omit<CashflowItem, 'id'> & { id?: string }

export async function saveCashflowItem(draft: CashflowItemDraft): Promise<CashflowItem> {
  const { rule } = draft
  const id = draft.id ?? newId()
  // Alanlar tek tek kopyalanır (Vue proxy'si saklanamaz); kurala ait olmayanlar null'lanır ki
  // eski değerler kalmasın.
  const item: CashflowItem = {
    id,
    kind: draft.kind,
    name: draft.name.trim(),
    amount: draft.amount,
    categoryId: draft.categoryId,
    rule: {
      frequency: rule.frequency,
      interval: rule.frequency === 'once' ? 1 : rule.interval,
      startDate: rule.startDate,
      endDate: rule.frequency === 'once' ? null : rule.endDate,
      dayOfMonth:
        rule.frequency === 'monthly' || rule.frequency === 'yearly'
          ? (rule.dayOfMonth ?? null)
          : null,
      dayOfWeek: rule.frequency === 'weekly' ? (rule.dayOfWeek ?? null) : null,
      monthOfYear: rule.frequency === 'yearly' ? (rule.monthOfYear ?? null) : null,
    },
    isActive: draft.isActive,
    notes: draft.notes?.trim() || null,
  }
  try {
    await db.transaction('rw', db.items, db.categories, async () => {
      const existing = draft.id ? await db.items.get(draft.id) : undefined
      if (draft.id && !existing) throw new DataError('Kayıt bulunamadı')
      if (item.categoryId && !(await db.categories.get(item.categoryId))) {
        throw new DataError('Kategori bulunamadı')
      }
      const record = { ...item, createdAt: existing?.createdAt ?? new Date().toISOString() }
      assertRow('items', record)
      await db.items.put(record)
    })
  } catch (e) {
    throw new DataError('Kayıt kaydedilemedi', e)
  }
  return item
}

export async function deleteCashflowItem(id: string): Promise<void> {
  try {
    await db.transaction('rw', db.items, db.occurrences, async () => {
      await db.occurrences.where('itemId').equals(id).delete()
      await db.items.delete(id)
    })
  } catch (e) {
    throw new DataError('Kayıt silinemedi', e)
  }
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
  try {
    return await db.transaction('rw', db.items, db.occurrences, async () => {
      if (!(await db.items.get(itemId))) throw new DataError('Kayıt bulunamadı')
      const existing = await db.occurrences
        .where('[itemId+originalDate]')
        .equals([itemId, originalDate])
        .first()
      const record: OccurrenceRecord = {
        id: existing?.id ?? newId(),
        itemId,
        originalDate,
        amount: patch.amount,
        dueDate: patch.dueDate,
        completedAt: patch.completedAt,
        isSkipped: patch.isSkipped,
      }
      assertRow('occurrences', record)
      await db.occurrences.put(record)
      return record
    })
  } catch (e) {
    throw new DataError('Kayıt güncellenemedi', e)
  }
}

/** Override'ı kalmamış kaydı tamamen siler (tablo şişmesin). */
export async function deleteOccurrence(id: string): Promise<void> {
  try {
    await db.occurrences.delete(id)
  } catch (e) {
    throw new DataError('Kayıt güncellenemedi', e)
  }
}
