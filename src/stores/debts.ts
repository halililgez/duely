import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as api from '@/data/debts'
import type { DebtDraft } from '@/data/debts'
import type { Debt, Installment } from '@/domain/debt'
import { summarizeDebt } from '@/domain/debt'
import { todayInIstanbul } from '@/domain/dates'
import type { Kurus } from '@/domain/money'

export const useDebtsStore = defineStore('debts', () => {
  const debts = ref<Debt[]>([])
  const loaded = ref(false)
  const loading = ref(false)
  let inflight: Promise<void> | null = null

  /** İlk yüklemede veya `force` ile sunucudan çeker; eşzamanlı çağrıları birleştirir. */
  function load(force = false): Promise<void> {
    if (loaded.value && !force) return Promise.resolve()
    inflight ??= (async () => {
      loading.value = true
      try {
        debts.value = await api.fetchDebts()
        loaded.value = true
      } finally {
        loading.value = false
        inflight = null
      }
    })()
    return inflight
  }

  function byId(id: string): Debt | undefined {
    return debts.value.find((d) => d.id === id)
  }

  async function refreshOne(id: string) {
    const fresh = await api.fetchDebt(id)
    const index = debts.value.findIndex((d) => d.id === id)
    if (!fresh) {
      if (index >= 0) debts.value.splice(index, 1)
    } else if (index >= 0) {
      debts.value[index] = fresh
    } else {
      debts.value.push(fresh)
    }
  }

  async function save(draft: DebtDraft, installments: Installment[] | null): Promise<string> {
    const id = await api.saveDebt(draft, installments)
    await refreshOne(id)
    return id
  }

  async function remove(id: string) {
    await api.deleteDebt(id)
    debts.value = debts.value.filter((d) => d.id !== id)
  }

  async function setArchived(id: string, archived: boolean) {
    await api.setDebtArchived(id, archived)
    const debt = byId(id)
    if (debt) debt.isArchived = archived
  }

  function findInstallment(installmentId: string) {
    for (const debt of debts.value) {
      const inst = debt.installments.find((i) => i.id === installmentId)
      if (inst) return inst
    }
    return undefined
  }

  /** İyimser güncelleme: arayüz anında değişir, hata olursa geri alınır. */
  async function patchInstallment(installmentId: string, patch: Partial<Installment>) {
    const inst = findInstallment(installmentId)
    if (!inst) return
    const before = { ...inst }
    Object.assign(inst, patch)
    try {
      await api.updateInstallment(installmentId, patch)
    } catch (e) {
      Object.assign(inst, before)
      throw e
    }
  }

  function markPaid(installmentId: string, amount?: Kurus) {
    const inst = findInstallment(installmentId)
    if (!inst) return Promise.resolve()
    return patchInstallment(installmentId, {
      paidAt: todayInIstanbul(),
      paidAmount: amount ?? inst.amount,
    })
  }

  function markUnpaid(installmentId: string) {
    return patchInstallment(installmentId, { paidAt: null, paidAmount: null })
  }

  const totalRemaining = computed(() => {
    const today = todayInIstanbul()
    return debts.value
      .filter((d) => !d.isArchived)
      .reduce((sum, d) => sum + summarizeDebt(d.installments, today).remaining, 0)
  })

  function $reset() {
    debts.value = []
    loaded.value = false
  }

  return {
    debts,
    loaded,
    loading,
    load,
    byId,
    save,
    remove,
    setArchived,
    patchInstallment,
    markPaid,
    markUnpaid,
    totalRemaining,
    $reset,
  }
})
