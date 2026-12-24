// @vitest-environment node
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { createBackup, parseBackup } from '../backup'
import * as cats from '../categories'
import * as cf from '../cashflow'
import { db } from '../db'
import { errorMessage, DataError } from '../errors'

const category = (name: string, sortOrder = 0): cats.CategoryDraft => ({
  name,
  color: '#0a0a0a',
  kind: 'expense',
  sortOrder,
})

const item = (over: Partial<cf.CashflowItemDraft> = {}): cf.CashflowItemDraft => ({
  kind: 'expense',
  name: ' Kira ',
  amount: 100000,
  categoryId: null,
  rule: {
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-12-05',
    endDate: null,
    dayOfMonth: 5,
  },
  isActive: true,
  notes: '  ',
  ...over,
})

const patch: cf.OccurrencePatch = {
  amount: null,
  dueDate: null,
  completedAt: '2026-12-05',
  isSkipped: false,
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('kategoriler', () => {
  it('sortOrder, sonra Türkçe ada göre sıralar', async () => {
    await cats.insertCategories([category('Zeytin', 1), category('Çay', 1), category('Su', 0)])
    await cats.saveCategory(category('Dolmuş', 1))
    expect((await cats.fetchCategories()).map((c) => c.name)).toEqual([
      'Su',
      'Çay',
      'Dolmuş',
      'Zeytin',
    ])
  })

  it('aynı adı reddeder', async () => {
    await cats.saveCategory(category('Market'))
    await expect(cats.saveCategory(category(' Market '))).rejects.toThrow(
      'Bu adda bir kategori zaten var',
    )
  })

  it('toplu eklemede biri çakışırsa hiçbiri eklenmez', async () => {
    await cats.saveCategory(category('Market'))
    await expect(cats.insertCategories([category('Kira'), category('Market')])).rejects.toThrow(
      DataError,
    )
    expect(await db.categories.count()).toBe(1)
  })

  it('silinince kalem kalır, kategorisiz olur', async () => {
    const c = await cats.saveCategory(category('Kira'))
    await cf.saveCashflowItem(item({ categoryId: c.id }))
    await cats.deleteCategory(c.id)
    const { items } = await cf.fetchCashflow()
    expect(items).toHaveLength(1)
    expect(items[0]!.categoryId).toBeNull()
  })
})

describe('gelir/gider', () => {
  it('kırpar ve kurala ait olmayan alanları boşaltır', async () => {
    const saved = await cf.saveCashflowItem(
      reactive(
        item({
          rule: {
            frequency: 'once',
            interval: 3,
            startDate: '2026-12-05',
            endDate: '2027-01-01',
            dayOfMonth: 5,
          },
        }),
      ),
    )
    expect(saved).toMatchObject({ name: 'Kira', notes: null })
    expect(saved.rule).toEqual({
      frequency: 'once',
      interval: 1,
      startDate: '2026-12-05',
      endDate: null,
      dayOfMonth: null,
      dayOfWeek: null,
      monthOfYear: null,
    })
  })

  it('güncelleme createdAt değerini korur', async () => {
    const saved = await cf.saveCashflowItem(item())
    const before = (await db.items.get(saved.id))!.createdAt
    await cf.saveCashflowItem({ ...saved, name: 'Aidat' })
    expect(await db.items.get(saved.id)).toMatchObject({ name: 'Aidat', createdAt: before })
  })

  it('olmayan kalem ya da kategoriye yazmaz', async () => {
    await expect(cf.saveCashflowItem(item({ id: 'yok' }))).rejects.toThrow(DataError)
    await expect(cf.saveCashflowItem(item({ categoryId: 'yok' }))).rejects.toThrow(DataError)
    await expect(cf.upsertOccurrence('yok', '2026-12-05', patch)).rejects.toThrow(DataError)
    expect(await db.items.count()).toBe(0)
    expect(await db.occurrences.count()).toBe(0)
  })

  it('aynı tekrar ikinci kez yazılınca aynı kayıt güncellenir', async () => {
    const { id } = await cf.saveCashflowItem(item())
    const first = await cf.upsertOccurrence(id, '2026-12-05', patch)
    const second = await cf.upsertOccurrence(id, '2026-12-05', { ...patch, amount: 5000 })
    expect(second.id).toBe(first.id)
    expect((await cf.fetchCashflow()).records).toEqual([second])
  })

  it('kalem silinince tekrar kayıtları da silinir', async () => {
    const { id } = await cf.saveCashflowItem(item())
    await cf.upsertOccurrence(id, '2026-12-05', patch)
    await cf.deleteCashflowItem(id)
    expect(await cf.fetchCashflow()).toEqual({ items: [], records: [] })
  })

  it('uygulamanın yazdığı veri yedekten geri yüklenebilir', async () => {
    const c = await cats.saveCategory(category('Kira'))
    const { id } = await cf.saveCashflowItem(item({ categoryId: c.id }))
    await cf.upsertOccurrence(id, '2026-12-05', patch)
    const backup = await createBackup()
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup)
  })
})

describe('errorMessage', () => {
  it('depo dolunca anlaşılır mesaj verir', () => {
    const quota = Object.assign(new Error('quota'), { name: 'QuotaExceededError' })
    const aborted = Object.assign(new Error('aborted'), { name: 'AbortError', inner: quota })
    expect(new DataError('Kaydedilemedi', quota).message).toBe('Kaydedilemedi: cihazda yer kalmadı')
    expect(errorMessage(new DataError('Kaydedilemedi', aborted))).toBe(
      'Kaydedilemedi: cihazda yer kalmadı',
    )
  })
})
