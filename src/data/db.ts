import Dexie, { type Table } from 'dexie'
import type { CashflowItem, Category, OccurrenceRecord } from '@/domain/cashflow'
import type { Debt, Installment } from '@/domain/debt'

/** Cihazda saklanan kayıtlar: domain tipleri (tutarlar kuruş). Taksitler ayrı tabloda. */
export type DebtRecord = Omit<Debt, 'installments'>
export type InstallmentRecord = Installment & { id: string; debtId: string }
export type ItemRecord = CashflowItem & { createdAt: string }

export const db = new Dexie('duely') as Dexie & {
  categories: Table<Category, string>
  debts: Table<DebtRecord, string>
  installments: Table<InstallmentRecord, string>
  items: Table<ItemRecord, string>
  occurrences: Table<OccurrenceRecord, string>
}

db.version(1).stores({
  categories: 'id, &name',
  debts: 'id',
  installments: 'id, debtId, &[debtId+seq]',
  items: 'id, categoryId',
  occurrences: 'id, itemId, &[itemId+originalDate]',
})

export const newId = (): string => crypto.randomUUID()
