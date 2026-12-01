import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as api from '@/data/cashflow'
import type { CashflowItemDraft, OccurrencePatch } from '@/data/cashflow'
import type { CashflowItem, Category, Occurrence, OccurrenceRecord } from '@/domain/cashflow'
import { quickExpenseDraft, type QuickExpenseInput } from '@/domain/quickExpense'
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
    // Süren bir yükleme, kayıttan önceki anlık görüntüyle dönüp yeni kalemi silmesin.
    if (inflight) await inflight.catch(() => {})
    const previous = draft.id ? itemById(draft.id) : undefined
    const saved = await api.saveCashflowItem(draft)
    const index = items.value.findIndex((i) => i.id === saved.id)
    if (index >= 0) items.value[index] = saved
    else items.value.push(saved)
    if (previous) await moveOnceRecord(previous, saved)
    return saved
  }

  /**
   * Tek seferlik kalemin tarihi değişince eski tarihteki kaydı (ör. ödendi) yeni tarihe taşır;
   * yoksa eski kayıt geçmiş olarak kalır ve harcama iki kez sayılır.
   */
  async function moveOnceRecord(previous: CashflowItem, saved: CashflowItem) {
    const from = previous.rule.startDate
    const to = saved.rule.startDate
    if (previous.rule.frequency !== 'once' || saved.rule.frequency !== 'once' || from === to) return
    const old = findRecord(saved.id, from)
    if (!old) return
    const moved = await api.upsertOccurrence(saved.id, to, {
      amount: old.amount,
      dueDate: null,
      completedAt:
        old.completedAt === null ? null : old.completedAt === from ? to : old.completedAt,
      isSkipped: old.isSkipped,
    })
    await api.deleteOccurrence(old.id)
    records.value = [
      ...records.value.filter((r) => r.itemId !== saved.id || (r !== old && r.originalDate !== to)),
      moved,
    ]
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

  /** Hızlı harcama: tek seferlik gideri kaydeder ve o tarihte ödendi işaretler. */
  async function addQuickExpense(input: QuickExpenseInput, categories: readonly Category[]) {
    const result = quickExpenseDraft(input, categories, todayInIstanbul())
    if ('error' in result) throw new Error(result.error)
    const item = await saveItem(result.draft)
    try {
      await updateOccurrence(
        { item, originalDate: input.date },
        { amount: null, dueDate: null, completedAt: input.date, isSkipped: false },
      )
    } catch {
      throw new Error('Harcama eklendi ama ödendi işaretlenemedi')
    }
    return item
  }

  return {
    items,
    addQuickExpense,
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
