import { DataError } from './errors'
import { DEBT_TYPE_LABELS } from '@/domain/debt'
import { parseIso } from '@/domain/dates'
import { FREQUENCY_LABELS, validateRule, type RecurrenceRule } from '@/domain/recurrence'

/**
 * Kayıtların uyması gereken kurallar. Hem yazarken hem yedek okurken uygulanır:
 * uygulama, geri yükleyemeyeceği bir şeyi saklamaz.
 */
type Check = (value: unknown) => boolean
export type Row = Record<string, unknown>

export const isRow = (v: unknown): v is Row =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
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

const SCHEMA = {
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
} satisfies Record<string, Record<string, Check>>

export type TableName = keyof typeof SCHEMA
export const TABLES = Object.keys(SCHEMA) as TableName[]

export function isValidRow(table: TableName, row: object): boolean {
  const values = row as Row
  const fields: Record<string, Check> = SCHEMA[table]
  if (!Object.entries(fields).every(([field, check]) => check(values[field]))) return false
  return table !== 'installments' || (values.paidAt === null) === (values.paidAmount === null)
}

export function assertRow(table: TableName, row: object): void {
  if (!isValidRow(table, row)) throw new DataError('Geçersiz tutar, tarih ya da ad')
}
