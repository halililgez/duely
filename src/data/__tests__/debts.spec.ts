// @vitest-environment node
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { createBackup, parseBackup } from '../backup'
import { db } from '../db'
import * as api from '../debts'
import { DataError } from '../errors'
import type { Installment } from '@/domain/debt'

const draft: api.DebtDraft = {
  name: ' Konut ',
  type: 'bank_loan',
  creditor: '  ',
  principal: null,
  installmentCount: 3,
  installmentAmount: 150050,
  firstDueDate: '2027-01-15',
  paymentDay: 15,
  shiftWeekend: false,
  notes: null,
}

const plan = (seqs = [1, 2, 3]): Installment[] =>
  seqs.map((seq) => ({
    seq,
    dueDate: `2027-0${seq}-15`,
    amount: 150050,
    paidAt: null,
    paidAmount: null,
  }))

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('borçlar', () => {
  it('borcu ve planı kaydeder; taksitler seq sırasıyla döner', async () => {
    const id = await api.saveDebt(reactive(draft), reactive(plan([3, 1, 2])))
    const debt = await api.fetchDebt(id)
    expect(debt).toMatchObject({ name: 'Konut', creditor: null, isArchived: false })
    expect(debt!.installments.map((i) => i.seq)).toEqual([1, 2, 3])
    expect(debt!.installments[0]).not.toHaveProperty('debtId')
    expect(await api.fetchDebts()).toEqual([debt])
  })

  it('olmayan borç için null döner', async () => {
    expect(await api.fetchDebt('yok')).toBeNull()
  })

  it('plansız yeni borcu ve olmayan id ile kaydı reddeder', async () => {
    await expect(api.saveDebt(draft, null)).rejects.toThrow('Yeni borç için taksit planı gerekli')
    await expect(api.saveDebt(draft, [])).rejects.toThrow(DataError)
    await expect(api.saveDebt({ ...draft, id: 'yok' }, plan())).rejects.toThrow('Borç bulunamadı')
    expect(await db.debts.count()).toBe(0)
  })

  it('plan verilmezse taksitler ve arşiv durumu korunur', async () => {
    const id = await api.saveDebt(draft, plan())
    await api.setDebtArchived(id, true)
    const before = (await api.fetchDebt(id))!
    await api.saveDebt({ ...draft, id, name: 'Ev' }, null)
    expect(await api.fetchDebt(id)).toEqual({ ...before, name: 'Ev' })
  })

  it('plan verilirse taksitler tamamen değişir', async () => {
    const id = await api.saveDebt(draft, plan())
    await api.saveDebt({ ...draft, id, installmentCount: 1 }, plan([1]))
    expect((await api.fetchDebt(id))!.installments).toHaveLength(1)
    expect(await db.installments.count()).toBe(1)
  })

  it('yinelenen seq tüm işlemi geri alır', async () => {
    const id = await api.saveDebt(draft, plan())
    const before = await api.fetchDebt(id)
    await expect(api.saveDebt({ ...draft, id, name: 'Ev' }, plan([1, 1]))).rejects.toThrow(
      'Borç kaydedilemedi',
    )
    expect(await api.fetchDebt(id)).toEqual(before)
  })

  it('borçlar oluşturulma sırasıyla döner', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T09:00:00Z'))
    await api.saveDebt({ ...draft, name: 'ilk' }, plan())
    vi.setSystemTime(new Date('2026-12-02T09:00:00Z'))
    await api.saveDebt({ ...draft, name: 'ikinci' }, plan())
    vi.useRealTimers()
    expect((await api.fetchDebts()).map((d) => d.name)).toEqual(['ilk', 'ikinci'])
  })

  it('silinince taksitleri de silinir', async () => {
    const id = await api.saveDebt(draft, plan())
    await api.deleteDebt(id)
    expect(await db.debts.count()).toBe(0)
    expect(await db.installments.count()).toBe(0)
  })

  it('taksit yalnızca verilen alanlarla güncellenir; veri yedeklenebilir', async () => {
    const id = await api.saveDebt(draft, plan())
    const first = (await api.fetchDebt(id))!.installments[0]!
    await api.updateInstallment(first.id!, { paidAt: '2027-01-14', paidAmount: 100 })
    expect((await api.fetchDebt(id))!.installments[0]).toEqual({
      ...first,
      paidAt: '2027-01-14',
      paidAmount: 100,
    })
    await expect(api.updateInstallment('yok', { amount: 1 })).rejects.toThrow(DataError)
    const backup = await createBackup()
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup)
  })
})
