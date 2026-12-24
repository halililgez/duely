import { db, type DebtRecord, type InstallmentRecord, type ItemRecord } from './db'
import { DataError } from './errors'
import type { Category, OccurrenceRecord } from '@/domain/cashflow'
import { DEBT_TYPE_LABELS } from '@/domain/debt'
import { parseIso } from '@/domain/dates'
import { FREQUENCY_LABELS, validateRule, type RecurrenceRule } from '@/domain/recurrence'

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

type Check = (value: unknown) => boolean
type Row = Record<string, unknown>

const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
const text: Check = (v) => typeof v === 'string' && v.length > 0
const flag: Check = (v) => typeof v === 'boolean'
const money: Check = (v) => Number.isSafeInteger(v) && (v as number) > 0
const count: Check = money
const date: Check = (v) => {
  if (typeof v !== 'string') return false
  try {
    parseIso(v)
    return true
  } catch {
    return false
  }
}
const oneOf =
  (...values: string[]): Check =>
  (v) =>
    values.includes(v as string)
const optional =
  (check: Check): Check =>
  (v) =>
    v === null || check(v)
const rule: Check = (v) => {
  if (!isRow(v) || !oneOf(...Object.keys(FREQUENCY_LABELS))(v.frequency)) return false
  if (!date(v.startDate) || !optional(date)(v.endDate)) return false
  try {
    validateRule(v as unknown as RecurrenceRule)
    return true
  } catch {
    return false
  }
}

const SCHEMA: Record<string, Record<string, Check>> = {
  categories: {
    id: text,
    name: text,
    color: text,
    kind: oneOf('income', 'expense', 'both'),
    sortOrder: Number.isInteger,
  },
  debts: {
    id: text,
    name: text,
    type: oneOf(...Object.keys(DEBT_TYPE_LABELS)),
    creditor: optional(text),
    principal: optional(money),
    installmentCount: count,
    installmentAmount: money,
    firstDueDate: date,
    paymentDay: count,
    shiftWeekend: flag,
    notes: optional(text),
    isArchived: flag,
    createdAt: text,
  },
  installments: {
    id: text,
    debtId: text,
    seq: count,
    dueDate: date,
    amount: money,
    paidAt: optional(date),
    paidAmount: optional(money),
  },
  items: {
    id: text,
    kind: oneOf('income', 'expense'),
    name: text,
    amount: money,
    categoryId: optional(text),
    rule,
    isActive: flag,
    notes: optional(text),
    createdAt: text,
  },
  occurrences: {
    id: text,
    itemId: text,
    originalDate: date,
    amount: optional(money),
    dueDate: optional(date),
    completedAt: optional(date),
    isSkipped: flag,
  },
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

  for (const [table, fields] of Object.entries(SCHEMA)) {
    const rows = data[table]
    assert(Array.isArray(rows))
    const ids = new Set<unknown>()
    for (const row of rows) {
      assert(isRow(row))
      for (const [field, check] of Object.entries(fields)) assert(check(row[field]))
      ids.add(row.id)
    }
    assert(ids.size === rows.length)
  }

  const backup = data as unknown as Backup
  const debtIds = new Set(backup.debts.map((d) => d.id))
  const itemIds = new Set(backup.items.map((i) => i.id))
  const categoryIds = new Set(backup.categories.map((c) => c.id))
  assert(backup.installments.every((i) => debtIds.has(i.debtId)))
  assert(backup.installments.every((i) => (i.paidAt === null) === (i.paidAmount === null)))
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
