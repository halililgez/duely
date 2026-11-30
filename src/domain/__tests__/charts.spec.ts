import { describe, expect, it } from 'vitest'
import { debtBurndown, monthlyFlow } from '../charts'
import { buildCalendar } from '../calendar'
import type { CashflowItem } from '../cashflow'
import type { Debt, Installment } from '../debt'

const today = '2026-11-15'

const inst = (
  seq: number,
  dueDate: string,
  amount: number,
  paid?: { at: string; amount: number },
): Installment => ({
  id: `i-${dueDate}-${amount}`,
  seq,
  dueDate,
  amount,
  paidAt: paid?.at ?? null,
  paidAmount: paid?.amount ?? null,
})

const debt = (name: string, installments: Installment[], isArchived = false): Debt => ({
  id: name,
  name,
  type: 'bank_loan',
  creditor: null,
  principal: null,
  installmentCount: installments.length,
  installmentAmount: installments[0]?.amount ?? 0,
  firstDueDate: installments[0]?.dueDate ?? today,
  paymentDay: 10,
  shiftWeekend: false,
  notes: null,
  isArchived,
  createdAt: '2026-01-01',
  installments,
})

const item = (
  id: string,
  kind: 'income' | 'expense',
  amount: number,
  startDate: string,
): CashflowItem => ({
  id,
  kind,
  name: id,
  amount,
  categoryId: null,
  rule: { frequency: 'monthly', interval: 1, startDate, endDate: null },
  isActive: true,
  notes: null,
})

const pairs = (b: ReturnType<typeof debtBurndown>) =>
  b.points.map((p) => [p.month, p.remaining] as const)

describe('debtBurndown', () => {
  it('bugünkü kalan ve her ay sonundaki kalan; ödenmiş ve arşivli hariç', () => {
    const b = debtBurndown(
      [
        debt('A', [
          inst(1, '2026-11-10', 1000),
          inst(2, '2026-12-10', 1000),
          inst(3, '2027-01-10', 1000),
        ]),
        debt('B', [inst(1, '2026-11-20', 500, { at: '2026-11-14', amount: 300 })]),
        debt('C', [inst(1, '2026-12-01', 9999)], true),
      ],
      today,
    )
    expect(b.start).toBe(3000)
    expect(pairs(b)).toEqual([
      ['2026-11', 2000],
      ['2026-12', 1000],
      ['2027-01', 0],
    ])
  })

  it('bu ay bitecek tek taksit: tek nokta 0', () => {
    const b = debtBurndown([debt('A', [inst(1, '2026-11-25', 700)])], today)
    expect(b.start).toBe(700)
    expect(pairs(b)).toEqual([['2026-11', 0]])
  })

  it('aktif borç yoksa boş', () => {
    expect(debtBurndown([], today)).toEqual({ start: 0, points: [] })
  })
})

describe('monthlyFlow', () => {
  const cal = buildCalendar(
    [debt('Kredi', [inst(1, '2026-11-12', 410000)])],
    [item('Maaş', 'income', 4000000, '2026-01-01'), item('Kira', 'expense', 1500000, '2026-01-02')],
    [],
    '2026-01-01',
    '2027-03-31',
  )

  it('bu ay dahil önceki 3 ve sonraki 3 ay', () => {
    expect(monthlyFlow(cal, '2026-11', today).map((m) => m.month)).toEqual([
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ])
  })

  it('ayın beklenen geliri, çıkışı (gider + taksit) ve kalanı', () => {
    const nov = monthlyFlow(cal, '2026-11', today).find((m) => m.month === '2026-11')
    expect(nov).toEqual({ month: '2026-11', income: 4000000, outflow: 1910000, leftover: 2090000 })
  })
})
