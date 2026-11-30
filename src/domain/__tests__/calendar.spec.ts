import { describe, expect, it } from 'vitest'
import {
  buildCalendar,
  dueBefore,
  monthBalance,
  nextPayday,
  salaryCategoryIds,
  upcomingPayments,
} from '../calendar'
import type { CashflowItem, Category, OccurrenceRecord } from '../cashflow'
import type { Debt, Installment } from '../debt'

const today = '2026-11-15'

const item = (
  id: string,
  kind: 'income' | 'expense',
  amount: number,
  startDate: string,
  frequency: 'monthly' | 'once' = 'monthly',
): CashflowItem => ({
  id,
  kind,
  name: id,
  amount,
  categoryId: null,
  rule: { frequency, interval: 1, startDate, endDate: null },
  isActive: true,
  notes: null,
})

const record = (patch: Partial<OccurrenceRecord> & { itemId: string; originalDate: string }) => ({
  id: `r-${patch.itemId}-${patch.originalDate}`,
  amount: null,
  dueDate: null,
  completedAt: null,
  isSkipped: false,
  ...patch,
})

const inst = (
  seq: number,
  dueDate: string,
  amount: number,
  paid?: { at: string; amount: number },
): Installment => ({
  id: `i-${dueDate}`,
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
  paymentDay: 12,
  shiftWeekend: false,
  notes: null,
  isArchived,
  createdAt: '2026-01-01',
  installments,
})

const salary = item('Maaş', 'income', 4000000, '2026-11-01')
const bill = item('Kira', 'expense', 1500000, '2026-11-02')
const RANGE = ['2025-11-01', '2026-12-31'] as const

describe('monthBalance', () => {
  it('ayın bilançosu: gelir - gider - taksit', () => {
    const cal = buildCalendar(
      [debt('Kredi', [inst(1, '2026-11-12', 410000)])],
      [salary, bill],
      [],
      ...RANGE,
    )
    const b = monthBalance(cal, '2026-11', today)
    expect(b.income.expected).toBe(4000000)
    expect(b.expense.expected).toBe(1500000)
    expect(b.installments.expected).toBe(410000)
    expect(b.leftover).toBe(2090000)
  })

  it('kısmi ödenmiş taksit: ödenen paidAmount, kalacak beklenenle', () => {
    const cal = buildCalendar(
      [debt('Kredi', [inst(1, '2026-11-12', 410000, { at: '2026-11-12', amount: 300000 })])],
      [salary, bill],
      [],
      ...RANGE,
    )
    const b = monthBalance(cal, '2026-11', today)
    expect(b.installments.done).toBe(300000)
    expect(b.installments.expected).toBe(410000)
    expect(b.leftover).toBe(2090000)
  })

  it('atlanan tekrar girmez', () => {
    const skipped = [record({ itemId: 'Kira', originalDate: '2026-11-02', isSkipped: true })]
    const cal = buildCalendar([], [bill], skipped, ...RANGE)
    expect(monthBalance(cal, '2026-11', today).expense.expected).toBe(0)
    expect(upcomingPayments(cal, '2026-11-01').some((e) => e.dueDate === '2026-11-02')).toBe(false)
  })

  it('başka aya kaydırılmış tekrar yeni ayında sayılır', () => {
    const moved = [record({ itemId: 'Kira', originalDate: '2026-11-02', dueDate: '2026-12-03' })]
    const once = item('Kira', 'expense', 1500000, '2026-11-02', 'once')
    const cal = buildCalendar([], [once], moved, ...RANGE)
    expect(monthBalance(cal, '2026-11', today).expense.expected).toBe(0)
    expect(monthBalance(cal, '2026-12', today).expense.expected).toBe(1500000)
  })

  it('önceki aylardan ödenmemiş çıkışlar ayrı', () => {
    const octBill = item('Fatura', 'expense', 50000, '2026-10-05', 'once')
    const cal = buildCalendar(
      [debt('Kredi', [inst(1, '2026-10-12', 410000), inst(2, '2026-11-12', 410000)])],
      [salary, octBill],
      [],
      ...RANGE,
    )
    const nov = monthBalance(cal, '2026-11', today)
    expect(nov.overdueBefore).toBe(460000)
    expect(nov.leftover).toBe(4000000 - 410000)
    expect(monthBalance(cal, '2026-10', today).overdueBefore).toBe(0)
  })

  it('arşivli borç yok', () => {
    const cal = buildCalendar(
      [debt('Eski', [inst(1, '2026-11-12', 410000)], true)],
      [],
      [],
      ...RANGE,
    )
    expect(cal).toEqual([])
  })
})

describe('upcomingPayments', () => {
  it('yaklaşan: bugün dahil 7 gün, yalnız ödenmemiş çıkışlar', () => {
    const cal = buildCalendar(
      [
        debt('B', [
          inst(1, '2026-11-15', 1000),
          inst(2, '2026-11-16', 1000, { at: '2026-11-10', amount: 1000 }),
          inst(3, '2026-11-21', 1000),
          inst(4, '2026-11-22', 1000),
        ]),
        debt('A', [inst(1, '2026-11-14', 1000)]),
      ],
      [
        item('Prim', 'income', 1000, '2026-11-17', 'once'),
        item('Su', 'expense', 1000, '2026-11-18', 'once'),
      ],
      [],
      ...RANGE,
    )
    expect(upcomingPayments(cal, today).map((e) => [e.dueDate, e.title])).toEqual([
      ['2026-11-15', 'B'],
      ['2026-11-18', 'Su'],
      ['2026-11-21', 'B'],
    ])
  })

  it('bu oturumda işaretlenen ödenmiş satır, keep ile listede kalır', () => {
    const cal = buildCalendar(
      [debt('B', [inst(1, '2026-11-16', 1000, { at: '2026-11-15', amount: 1000 })])],
      [],
      [],
      ...RANGE,
    )
    expect(upcomingPayments(cal, today)).toEqual([])
    const keep = new Set(['inst:i-2026-11-16'])
    expect(upcomingPayments(cal, today, 7, keep).map((e) => e.dueDate)).toEqual(['2026-11-16'])
  })
})

describe('nextPayday', () => {
  const pay: CashflowItem = {
    ...item('Maaş', 'income', 4000000, '2026-11-20'),
    categoryId: 'c-maas',
  }
  const ids = new Set(['c-maas'])

  it('bugünden sonraki ilk alınmamış maaş', () => {
    const cal = buildCalendar([], [pay], [], ...RANGE)
    expect(nextPayday(cal, today, ids)).toBe('2026-11-20')
  })

  it('bugünkü maaş sayılmaz; sonraki ay', () => {
    const cal = buildCalendar([], [pay], [], ...RANGE)
    expect(nextPayday(cal, '2026-11-20', ids)).toBe('2026-12-20')
  })

  it('alınmış maaş atlanır', () => {
    const cal = buildCalendar(
      [],
      [pay],
      [record({ itemId: 'Maaş', originalDate: '2026-11-20', completedAt: '2026-11-14' })],
      ...RANGE,
    )
    expect(nextPayday(cal, today, ids)).toBe('2026-12-20')
  })

  it('kaydırılmış tarih kullanılır', () => {
    const cal = buildCalendar(
      [],
      [pay],
      [record({ itemId: 'Maaş', originalDate: '2026-11-20', dueDate: '2026-11-19' })],
      ...RANGE,
    )
    expect(nextPayday(cal, today, ids)).toBe('2026-11-19')
  })

  it('Maaş kategorisinde kalem yoksa null', () => {
    const cal = buildCalendar([], [salary], [], ...RANGE)
    expect(nextPayday(cal, today, ids)).toBeNull()
  })
})

describe('dueBefore', () => {
  it('maaş gününden önceki ödenmemiş çıkışlar; gecikmiş dahil, maaş günü hariç', () => {
    const cal = buildCalendar(
      [debt('Kredi', [inst(1, '2026-11-10', 410000), inst(2, '2026-11-20', 410000)])],
      [item('Kira', 'expense', 1500000, '2026-11-18', 'once'), salary],
      [],
      ...RANGE,
    )
    expect(dueBefore(cal, '2026-11-20').map((e) => [e.title, e.dueDate])).toEqual([
      ['Kredi', '2026-11-10'],
      ['Kira', '2026-11-18'],
    ])
  })

  it('ödenmiş hariç, keep içindeyse kalır', () => {
    const cal = buildCalendar(
      [debt('Kredi', [inst(1, '2026-11-16', 1000, { at: '2026-11-15', amount: 1000 })])],
      [],
      [],
      ...RANGE,
    )
    expect(dueBefore(cal, '2026-11-20')).toEqual([])
    const keep = new Set(['inst:i-2026-11-16'])
    expect(dueBefore(cal, '2026-11-20', keep).map((e) => e.dueDate)).toEqual(['2026-11-16'])
  })
})

describe('salaryCategoryIds', () => {
  it('ad eşleşmesi büyük/küçük harf ve boşluk duyarsız, gider kategorisi hariç', () => {
    const cat = (id: string, name: string, kind: Category['kind']): Category => ({
      id,
      name,
      kind,
      color: '#000',
      sortOrder: 0,
    })
    const ids = salaryCategoryIds([
      cat('a', ' MAAŞ ', 'income'),
      cat('b', 'Maaş', 'expense'),
      cat('c', 'Ek gelir', 'income'),
      cat('d', 'maaş', 'both'),
    ])
    expect([...ids].sort()).toEqual(['a', 'd'])
  })
})
