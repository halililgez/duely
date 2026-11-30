import { supabase } from './supabase'
import { toDbAmount, toKurus, type Kurus } from '@/domain/money'
import type { IsoDate } from '@/domain/dates'
import type { Debt, DebtType, Installment } from '@/domain/debt'
import { DataError } from './errors'

interface InstallmentRow {
  id: string
  seq: number
  due_date: string
  amount: string | number
  paid_at: string | null
  paid_amount: string | number | null
}

interface DebtRow {
  id: string
  name: string
  type: DebtType
  creditor: string | null
  principal: string | number | null
  installment_count: number
  installment_amount: string | number
  first_due_date: string
  payment_day: number
  shift_weekend: boolean
  notes: string | null
  is_archived: boolean
  created_at: string
  debt_installments: InstallmentRow[]
}

const DEBT_SELECT = '*, debt_installments(id, seq, due_date, amount, paid_at, paid_amount)'

function mapInstallment(row: InstallmentRow): Installment {
  return {
    id: row.id,
    seq: row.seq,
    dueDate: row.due_date,
    amount: toKurus(row.amount),
    paidAt: row.paid_at,
    paidAmount: row.paid_amount === null ? null : toKurus(row.paid_amount),
  }
}

function mapDebt(row: DebtRow): Debt {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    creditor: row.creditor,
    principal: row.principal === null ? null : toKurus(row.principal),
    installmentCount: row.installment_count,
    installmentAmount: toKurus(row.installment_amount),
    firstDueDate: row.first_due_date,
    paymentDay: row.payment_day,
    shiftWeekend: row.shift_weekend,
    notes: row.notes,
    isArchived: row.is_archived,
    createdAt: row.created_at,
    installments: row.debt_installments.map(mapInstallment).sort((a, b) => a.seq - b.seq),
  }
}

export async function fetchDebts(): Promise<Debt[]> {
  const { data, error } = await supabase
    .from('debts')
    .select(DEBT_SELECT)
    .order('created_at', { ascending: true })
  if (error) throw new DataError('Borçlar yüklenemedi', error)
  return (data as DebtRow[]).map(mapDebt)
}

export async function fetchDebt(id: string): Promise<Debt | null> {
  const { data, error } = await supabase
    .from('debts')
    .select(DEBT_SELECT)
    .eq('id', id)
    .maybeSingle()
  if (error) throw new DataError('Borç yüklenemedi', error)
  return data ? mapDebt(data as DebtRow) : null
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
 * Borç + plan tek transaction'da yazılır (bkz. save_debt SQL fonksiyonu).
 */
export async function saveDebt(
  draft: DebtDraft,
  installments: Installment[] | null,
): Promise<string> {
  const payload = {
    id: draft.id ?? null,
    name: draft.name.trim(),
    type: draft.type,
    creditor: draft.creditor?.trim() || null,
    principal: draft.principal === null ? null : toDbAmount(draft.principal),
    installment_count: draft.installmentCount,
    installment_amount: toDbAmount(draft.installmentAmount),
    first_due_date: draft.firstDueDate,
    payment_day: draft.paymentDay,
    shift_weekend: draft.shiftWeekend,
    notes: draft.notes?.trim() || null,
  }
  const plan =
    installments?.map((i) => ({
      seq: i.seq,
      due_date: i.dueDate,
      amount: toDbAmount(i.amount),
      paid_at: i.paidAt,
      paid_amount: i.paidAmount === null ? null : toDbAmount(i.paidAmount),
    })) ?? null

  const { data, error } = await supabase.rpc('save_debt', { p_debt: payload, p_installments: plan })
  if (error) throw new DataError('Borç kaydedilemedi', error)
  return data as string
}

export async function deleteDebt(id: string): Promise<void> {
  const { error } = await supabase.from('debts').delete().eq('id', id)
  if (error) throw new DataError('Borç silinemedi', error)
}

export async function setDebtArchived(id: string, archived: boolean): Promise<void> {
  const { error } = await supabase.from('debts').update({ is_archived: archived }).eq('id', id)
  if (error) throw new DataError('Borç güncellenemedi', error)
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
  const row: Record<string, unknown> = {}
  if (patch.dueDate !== undefined) row.due_date = patch.dueDate
  if (patch.amount !== undefined) row.amount = toDbAmount(patch.amount)
  if (patch.paidAt !== undefined) row.paid_at = patch.paidAt
  if (patch.paidAmount !== undefined) {
    row.paid_amount = patch.paidAmount === null ? null : toDbAmount(patch.paidAmount)
  }
  const { error } = await supabase.from('debt_installments').update(row).eq('id', id)
  if (error) throw new DataError('Taksit güncellenemedi', error)
}
