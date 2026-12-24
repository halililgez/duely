import { db, type DebtRecord, type InstallmentRecord, type ItemRecord } from './db'
import { DataError } from './errors'
import type { Category, OccurrenceRecord } from '@/domain/cashflow'
import { isRow, isValidRow, TABLES } from './schema'

export interface Backup {
  app: 'duely'
  version: 1
  exportedAt: string
  categories: Category[]
  debts: DebtRecord[]
  installments: InstallmentRecord[]
  items: ItemRecord[]
  occurrences: OccurrenceRecord[]
}

export async function createBackup(): Promise<Backup> {
  // Tek transaction: tablolar aynı anın görüntüsü olsun.
  return db.transaction('r', db.tables, async () => ({
    app: 'duely' as const,
    version: 1 as const,
    exportedAt: new Date().toISOString(),
    categories: await db.categories.toArray(),
    debts: await db.debts.toArray(),
    installments: await db.installments.toArray(),
    items: await db.items.toArray(),
    occurrences: await db.occurrences.toArray(),
  }))
}

const INVALID = 'Dosya okunamadı: geçerli bir Duely yedeği değil'

function assert(condition: boolean): asserts condition {
  if (!condition) throw new DataError(INVALID)
}

/** Yedek metnini doğrular; herhangi bir sorunda DataError fırlatır, veritabanına dokunmaz. */
export function parseBackup(json: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    throw new DataError(INVALID)
  }
  assert(isRow(data) && data.app === 'duely')
  if (typeof data.version === 'number' && data.version > 1) {
    throw new DataError('Bu yedek daha yeni bir sürümle alınmış')
  }
  assert(data.version === 1 && typeof data.exportedAt === 'string')

  for (const table of TABLES) {
    const rows = data[table]
    assert(Array.isArray(rows))
    const ids = new Set<unknown>()
    for (const row of rows) {
      assert(isRow(row) && isValidRow(table, row))
      ids.add(row.id)
    }
    assert(ids.size === rows.length)
  }

  const backup = data as unknown as Backup
  const debtIds = new Set(backup.debts.map((d) => d.id))
  const itemIds = new Set(backup.items.map((i) => i.id))
  const categoryIds = new Set(backup.categories.map((c) => c.id))
  assert(backup.installments.every((i) => debtIds.has(i.debtId)))
  assert(backup.occurrences.every((o) => itemIds.has(o.itemId)))
  assert(backup.items.every((i) => i.categoryId === null || categoryIds.has(i.categoryId)))
  return backup
}

/** Cihazdaki tüm veriyi yedektekiyle değiştirir; hata olursa hiçbir şey değişmez. */
export async function restoreBackup(backup: Backup): Promise<void> {
  try {
    await db.transaction('rw', db.tables, async () => {
      for (const table of db.tables) await table.clear()
      await db.categories.bulkAdd(backup.categories)
      await db.debts.bulkAdd(backup.debts)
      await db.installments.bulkAdd(backup.installments)
      await db.items.bulkAdd(backup.items)
      await db.occurrences.bulkAdd(backup.occurrences)
    })
  } catch (e) {
    throw new DataError('Yedek içe aktarılamadı, mevcut veriler korundu', e)
  }
}
