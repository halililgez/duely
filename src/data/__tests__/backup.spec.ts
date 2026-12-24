// @vitest-environment node
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createBackup, parseBackup, restoreBackup, type Backup } from '../backup'
import { db } from '../db'
import { DataError } from '../errors'
import { sampleBackup } from './fixtures'

async function clear() {
  await Promise.all(db.tables.map((t) => t.clear()))
}

const tables = (b: Backup) => ({
  categories: b.categories,
  debts: b.debts,
  installments: b.installments,
  items: b.items,
  occurrences: b.occurrences,
})

describe('yedek', () => {
  beforeEach(clear)

  it('dışa aktar → temizle → içe aktar aynı kayıtları geri getirir', async () => {
    await restoreBackup(sampleBackup())
    const text = JSON.stringify(await createBackup())
    await clear()
    await restoreBackup(parseBackup(text))
    expect(tables(await createBackup())).toEqual(tables(sampleBackup()))
  })

  it('içe aktarma mevcut veriyi tamamen değiştirir', async () => {
    await restoreBackup(sampleBackup())
    await restoreBackup({ ...sampleBackup(), categories: [], items: [], occurrences: [] })
    expect(await db.items.count()).toBe(0)
    expect(await db.debts.count()).toBe(1)
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- bilerek bozuk veri üretiliyor
  const broken = (change: (b: any) => void) => {
    const b = sampleBackup()
    change(b)
    return JSON.stringify(b)
  }

  it.each([
    ['yarım kalmış JSON', '{"app":"duely"'],
    ['boş nesne', '{}'],
    ['null', 'null'],
    ['eksik tablo', broken((b) => delete b.debts)],
    ['ondalık tutar', broken((b) => (b.items[0].amount = 12.5))],
    ['sıfır taksit', broken((b) => (b.installments[0].amount = 0))],
    ['borcu olmayan taksit', broken((b) => (b.installments[0].debtId = 'yok'))],
    ['kalemi olmayan tekrar', broken((b) => (b.occurrences[0].itemId = 'yok'))],
    ['olmayan kategori', broken((b) => (b.items[0].categoryId = 'yok'))],
    ['bozuk tarih', broken((b) => (b.installments[0].dueDate = '15.01.2027'))],
    ['eksik kural', broken((b) => delete b.items[0].rule)],
    ['bilinmeyen borç türü', broken((b) => (b.debts[0].type = 'x'))],
    ['yinelenen id', broken((b) => b.categories.push({ ...b.categories[0], name: 'Başka' }))],
  ])('%s reddedilir', (_name, text) => {
    expect(() => parseBackup(text)).toThrow(DataError)
    expect(() => parseBackup(text)).toThrow('geçerli bir Duely yedeği değil')
  })

  it('yeni sürüm ayrı mesajla reddedilir', () => {
    expect(() => parseBackup(broken((b) => (b.version = 2)))).toThrow(
      'Bu yedek daha yeni bir sürümle alınmış',
    )
  })

  it('yinelenen (debtId, seq) ile içe aktarma geri alınır, eski veri durur', async () => {
    await restoreBackup(sampleBackup())
    const bad = sampleBackup()
    bad.categories = [{ ...bad.categories[0]!, name: 'Yeni' }]
    bad.installments[1]!.seq = 1
    await expect(restoreBackup(bad)).rejects.toThrow(DataError)
    expect(tables(await createBackup())).toEqual(tables(sampleBackup()))
  })
})
