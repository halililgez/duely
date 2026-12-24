import { db, newId, type DebtRecord, type InstallmentRecord } from './db'
import type { Kurus } from '@/domain/money'
import type { IsoDate } from '@/domain/dates'
import type { Debt, DebtType, Installment } from '@/domain/debt'
import { DataError } from './errors'
import { assertRow } from './schema'

function toDebt(record: DebtRecord, installments: InstallmentRecord[]): Debt {
  return {
    ...record,
    installments: installments
      .sort((a, b) => a.seq - b.seq)
      .map(({ debtId: _, ...installment }) => installment), // oxlint-disable-line no-unused-vars
  }
}

export async function fetchDebts(): Promise<Debt[]> {
  try {
    const [debts, installments] = await db.transaction('r', db.debts, db.installments, () =>
      Promise.all([db.debts.toArray(), db.installments.toArray()]),
    )
    const byDebt = new Map<string, InstallmentRecord[]>(debts.map((d) => [d.id, []]))
    for (const i of installments) byDebt.get(i.debtId)?.push(i)
    return debts
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((d) => toDebt(d, byDebt.get(d.id)!))
  } catch (e) {
    throw new DataError('Borçlar yüklenemedi', e)
  }
}

export async function fetchDebt(id: string): Promise<Debt | null> {
  try {
    return await db.transaction('r', db.debts, db.installments, async () => {
      const debt = await db.debts.get(id)
      if (!debt) return null
      return toDebt(debt, await db.installments.where('debtId').equals(id).toArray())
    })
  } catch (e) {
    throw new DataError('Borç yüklenemedi', e)
  }
}

/** Formdan gelen borç bilgisi (taksitler hariç). */
export interface DebtDraft {
  id?: string
  name: string
  type: DebtType
  creditor: string | null
  principal: Kurus | null
  installmentCount: number
  installmentAmount: Kurus
  firstDueDate: IsoDate
  paymentDay: number
  shiftWeekend: boolean
  notes: string | null
}

/**
 * Borcu kaydeder. `installments` null ise mevcut plan korunur (yalnızca bilgi değişikliği).
 * Borç + plan tek transaction'da yazılır.
 */
export async function saveDebt(
  draft: DebtDraft,
  installments: Installment[] | null,
): Promise<string> {
  const id = draft.id ?? newId()
  try {
    await db.transaction('rw', db.debts, db.installments, async () => {
      const existing = draft.id ? await db.debts.get(draft.id) : undefined
      if (draft.id && !existing) throw new DataError('Borç bulunamadı')
      if (!draft.id && !installments?.length) {
        throw new DataError('Yeni borç için taksit planı gerekli')
      }
      // Alanlar tek tek kopyalanır: Vue proxy'si saklanamaz.
      const record: DebtRecord = {
        id,
        name: draft.name.trim(),
        type: draft.type,
        creditor: draft.creditor?.trim() || null,
        // İsteğe bağlı alan: 0 yazmak "yok" demektir.
        principal: draft.principal || null,
        installmentCount: draft.installmentCount,
        installmentAmount: draft.installmentAmount,
        firstDueDate: draft.firstDueDate,
        paymentDay: draft.paymentDay,
        shiftWeekend: draft.shiftWeekend,
        notes: draft.notes?.trim() || null,
        isArchived: existing?.isArchived ?? false,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      }
      assertRow('debts', record)
      await db.debts.put(record)
      if (installments === null) return
      await db.installments.where('debtId').equals(id).delete()
      const rows = installments.map((i) => ({
        id: newId(),
        debtId: id,
        seq: i.seq,
        dueDate: i.dueDate,
        amount: i.amount,
        paidAt: i.paidAt,
        paidAmount: i.paidAmount,
      }))
      rows.forEach((row) => assertRow('installments', row))
      await db.installments.bulkAdd(rows)
    })
  } catch (e) {
    throw new DataError('Borç kaydedilemedi', e)
  }
  return id
}

export async function deleteDebt(id: string): Promise<void> {
  try {
    await db.transaction('rw', db.debts, db.installments, async () => {
      await db.installments.where('debtId').equals(id).delete()
      await db.debts.delete(id)
    })
  } catch (e) {
    throw new DataError('Borç silinemedi', e)
  }
}

export async function setDebtArchived(id: string, archived: boolean): Promise<void> {
  try {
    if (!(await db.debts.update(id, { isArchived: archived }))) {
      throw new DataError('Borç bulunamadı')
    }
  } catch (e) {
    throw new DataError('Borç güncellenemedi', e)
  }
}

export async function updateInstallment(
  id: string,
  patch: {
    dueDate?: IsoDate
    amount?: Kurus
    paidAt?: IsoDate | null
    paidAmount?: Kurus | null
  },
): Promise<void> {
  const changes: typeof patch = {}
  if (patch.dueDate !== undefined) changes.dueDate = patch.dueDate
  if (patch.amount !== undefined) changes.amount = patch.amount
  if (patch.paidAt !== undefined) changes.paidAt = patch.paidAt
  if (patch.paidAmount !== undefined) changes.paidAmount = patch.paidAmount
  try {
    await db.transaction('rw', db.installments, async () => {
      const current = await db.installments.get(id)
      if (!current) throw new DataError('Taksit bulunamadı')
      const next = { ...current, ...changes }
      assertRow('installments', next)
      await db.installments.put(next)
    })
  } catch (e) {
    throw new DataError('Taksit güncellenemedi', e)
  }
}
