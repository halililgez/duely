import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as api from '@/data/cashflow'
import type { CashflowItemDraft, OccurrencePatch } from '@/data/cashflow'
import type { CashflowItem, Occurrence, OccurrenceRecord } from '@/domain/cashflow'
import { todayInIstanbul } from '@/domain/dates'

export const useCashflowStore = defineStore('cashflow', () => {
  const items = ref<CashflowItem[]>([])
  const records = ref<OccurrenceRecord[]>([])
  const loaded = ref(false)
  let inflight: Promise<void> | null = null

  function load(force = false): Promise<void> {
    if (loaded.value && !force) return Promise.resolve()
    inflight ??= (async () => {
      try {
        const data = await api.fetchCashflow()
        items.value = data.items
        records.value = data.records
        loaded.value = true
      } finally {
        inflight = null
      }
    })()
    return inflight
  }

  function itemById(id: string) {
    return items.value.find((i) => i.id === id)
  }

  async function saveItem(draft: CashflowItemDraft) {
    const saved = await api.saveCashflowItem(draft)
    const index = items.value.findIndex((i) => i.id === saved.id)
    if (index >= 0) items.value[index] = saved
    else items.value.push(saved)
    return saved
  }

  async function removeItem(id: string) {
    await api.deleteCashflowItem(id)
    items.value = items.value.filter((i) => i.id !== id)
    records.value = records.value.filter((r) => r.itemId !== id)
  }

  function findRecord(itemId: string, originalDate: string) {
    return records.value.find((r) => r.itemId === itemId && r.originalDate === originalDate)
  }

  /**
   * Bir tekrarın durumunu günceller. Hiçbir override kalmadıysa kayıt silinir.
   * İyimser: arayüz anında güncellenir, hata olursa geri alınır.
   */
  async function updateOccurrence(
    o: Pick<Occurrence, 'item' | 'originalDate'>,
    patch: OccurrencePatch,
  ) {
    const existing = findRecord(o.item.id, o.originalDate)
    const before = records.value.slice()
    const isEmpty =
      patch.amount === null &&
      patch.dueDate === null &&
      patch.completedAt === null &&
      !patch.isSkipped

    // İyimser yerel güncelleme
    if (isEmpty) {
      records.value = records.value.filter((r) => r !== existing)
    } else if (existing) {
      // Nesneyi yerinde değiştirme: `before` aynı nesneleri tutuyor, geri alma bozulur.
      records.value = records.value.map((r) => (r === existing ? { ...r, ...patch } : r))
    } else {
      records.value.push({
        id: `tmp-${crypto.randomUUID()}`,
        itemId: o.item.id,
        originalDate: o.originalDate,
        ...patch,
      })
    }

    try {
      if (isEmpty) {
        if (existing && !existing.id.startsWith('tmp-')) await api.deleteOccurrence(existing.id)
        return
      }
      const saved = await api.upsertOccurrence(o.item.id, o.originalDate, patch)
      const index = records.value.findIndex(
        (r) => r.itemId === saved.itemId && r.originalDate === saved.originalDate,
      )
      if (index >= 0) records.value[index] = saved
    } catch (e) {
      records.value = before
      throw e
    }
  }

  function patchOf(o: Occurrence): OccurrencePatch {
    return {
      amount: o.record?.amount ?? null,
      dueDate: o.record?.dueDate ?? null,
      completedAt: o.completedAt,
      isSkipped: o.isSkipped,
    }
  }

  /** Alındı / ödendi işaretini değiştirir. */
  function toggleCompleted(o: Occurrence) {
    return updateOccurrence(o, {
      ...patchOf(o),
      isSkipped: false,
      completedAt: o.completedAt ? null : todayInIstanbul(),
    })
  }

  return {
    items,
    records,
    loaded,
    load,
    itemById,
    saveItem,
    removeItem,
    updateOccurrence,
    toggleCompleted,
    patchOf,
  }
})
