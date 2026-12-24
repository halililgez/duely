// @vitest-environment node
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createBackup, parseBackup } from '../backup'
import * as cf from '../cashflow'
import * as cats from '../categories'
import { db } from '../db'
import * as debts from '../debts'
import { DataError } from '../errors'

const draft: debts.DebtDraft = {
  name: 'Konut',
  type: 'bank_loan',
  creditor: null,
  principal: null,
  installmentCount: 1,
  installmentAmount: 100,
  firstDueDate: '2027-01-15',
  paymentDay: 15,
  shiftWeekend: false,
  notes: null,
}
const plan = [{ seq: 1, dueDate: '2027-01-15', amount: 100, paidAt: null, paidAmount: null }]
const item: cf.CashflowItemDraft = {
  kind: 'expense',
  name: 'Kira',
  amount: 100,
  categoryId: null,
  rule: { frequency: 'once', interval: 1, startDate: '2026-12-05', endDate: null },
  isActive: true,
  notes: null,
}
const patch = { amount: null, dueDate: null, completedAt: null, isSkipped: true }

/** Uygulamanın sakladığı her şey yedekten geri yüklenebilmeli. */
async function expectRestorable() {
  const backup = await createBackup()
  expect(() => parseBackup(JSON.stringify(backup))).not.toThrow()
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('yedeğin reddedeceği veri yazılmaz', () => {
  it('ana para 0 boş sayılır, eksi reddedilir', async () => {
    const id = await debts.saveDebt({ ...draft, principal: 0 }, plan)
    expect((await debts.fetchDebt(id))!.principal).toBeNull()
    await expect(debts.saveDebt({ ...draft, principal: -500 }, plan)).rejects.toThrow(DataError)
    await expectRestorable()
  })

  it('borç ve taksit', async () => {
    await expect(debts.saveDebt(draft, [{ ...plan[0]!, amount: 0 }])).rejects.toThrow(DataError)
    await expect(debts.saveDebt({ ...draft, name: '  ' }, plan)).rejects.toThrow(DataError)
    expect(await db.debts.count()).toBe(0)
    const id = await debts.saveDebt(draft, plan)
    const inst = (await debts.fetchDebt(id))!.installments[0]!
    for (const bad of [
      { dueDate: '20270-01-15' },
      { amount: 0 },
      { paidAt: '2027-01-15' },
      { paidAt: '2027-01-15', paidAmount: 0 },
    ]) {
      await expect(debts.updateInstallment(inst.id!, bad)).rejects.toThrow(DataError)
    }
    expect((await debts.fetchDebt(id))!.installments[0]).toEqual(inst)
    await expectRestorable()
  })

  it('kalem, tekrar ve kategori', async () => {
    await expect(cf.saveCashflowItem({ ...item, amount: -1 })).rejects.toThrow(DataError)
    await expect(cf.saveCashflowItem({ ...item, name: ' ' })).rejects.toThrow(DataError)
    const { id } = await cf.saveCashflowItem(item)
    await expect(cf.upsertOccurrence(id, '2026-12-05', { ...patch, amount: 0 })).rejects.toThrow(
      DataError,
    )
    await expect(
      cf.upsertOccurrence(id, '2026-12-05', { ...patch, dueDate: '20270-01-01' }),
    ).rejects.toThrow(DataError)
    const category = { name: ' ', color: '#000000', kind: 'both' as const, sortOrder: 0 }
    await expect(cats.saveCategory(category)).rejects.toThrow(DataError)
    await expect(cats.insertCategories([category])).rejects.toThrow(DataError)
    expect(await db.occurrences.count()).toBe(0)
    expect(await db.categories.count()).toBe(0)
    await expectRestorable()
  })
})
