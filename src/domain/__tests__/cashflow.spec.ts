import { describe, expect, it } from 'vitest'
import {
  buildOccurrences,
  occurrenceStatus,
  summarizeCashflow,
  type CashflowItem,
  type OccurrenceRecord,
} from '../cashflow'

const salary: CashflowItem = {
  id: 'salary',
  kind: 'income',
  name: 'Maaş',
  amount: 5000000,
  categoryId: null,
  rule: { frequency: 'monthly', interval: 1, startDate: '2026-01-15', endDate: null },
  isActive: true,
  notes: null,
}

const rent: CashflowItem = {
  id: 'rent',
  kind: 'expense',
  name: 'Kira',
  amount: 2000000,
  categoryId: null,
  rule: { frequency: 'monthly', interval: 1, startDate: '2026-01-01', endDate: null },
  isActive: true,
  notes: null,
}

const record = (patch: Partial<OccurrenceRecord>): OccurrenceRecord => ({
  id: 'r',
  itemId: 'rent',
  originalDate: '2026-12-01',
  amount: null,
  dueDate: null,
  completedAt: null,
  isSkipped: false,
  ...patch,
})

describe('buildOccurrences', () => {
  it('aydaki tekrarları tarihe göre sıralı üretir', () => {
    const list = buildOccurrences([salary, rent], [], '2026-12-01', '2026-12-31')
    expect(list.map((o) => [o.item.name, o.dueDate, o.amount])).toEqual([
      ['Kira', '2026-12-01', 2000000],
      ['Maaş', '2026-12-15', 5000000],
    ])
  })

  it('tutar override ve gerçekleşme bilgisini uygular', () => {
    const list = buildOccurrences(
      [rent],
      [record({ amount: 2100000, completedAt: '2026-12-02' })],
      '2026-12-01',
      '2026-12-31',
    )
    expect(list[0]).toMatchObject({ amount: 2100000, completedAt: '2026-12-02' })
  })

  it('tarihi başka aya kaydırılan tekrar yeni ayında görünür, eski ayında görünmez', () => {
    const moved = [record({ dueDate: '2027-01-03' })]
    expect(buildOccurrences([rent], moved, '2026-12-01', '2026-12-31')).toHaveLength(0)
    const jan = buildOccurrences([rent], moved, '2027-01-01', '2027-01-31')
    expect(jan.map((o) => [o.originalDate, o.dueDate])).toEqual([
      ['2027-01-01', '2027-01-01'],
      ['2026-12-01', '2027-01-03'],
    ])
  })

  it('atlanan tekrar varsayılan olarak gizlenir', () => {
    const skipped = [record({ isSkipped: true })]
    expect(buildOccurrences([rent], skipped, '2026-12-01', '2026-12-31')).toHaveLength(0)
    expect(
      buildOccurrences([rent], skipped, '2026-12-01', '2026-12-31', { includeSkipped: true }),
    ).toHaveLength(1)
  })

  it('pasif kalem yeni tekrar üretmez ama gerçekleşmiş geçmişi korur', () => {
    const paused = { ...rent, isActive: false }
    const history = [record({ originalDate: '2026-11-01', completedAt: '2026-11-01' })]
    expect(
      buildOccurrences([paused], history, '2026-11-01', '2026-12-31').map((o) => o.dueDate),
    ).toEqual(['2026-11-01'])
  })

  it('kural değişince eski gerçekleşmiş kayıt kaybolmaz', () => {
    const changed = { ...rent, rule: { ...rent.rule, dayOfMonth: 10 } }
    const history = [record({ originalDate: '2026-12-01', completedAt: '2026-12-01' })]
    expect(
      buildOccurrences([changed], history, '2026-12-01', '2026-12-31').map((o) => o.dueDate),
    ).toEqual(['2026-12-01', '2026-12-10'])
  })
})

describe('occurrenceStatus', () => {
  const [o] = buildOccurrences([rent], [], '2026-12-01', '2026-12-31')
  it.each([
    ['2026-11-30', 'upcoming'],
    ['2026-12-01', 'due_today'],
    ['2026-12-02', 'overdue'],
  ])('bugün %s → %s', (today, expected) => {
    expect(occurrenceStatus(o!, today)).toBe(expected)
  })
  it('gerçekleşmiş ve atlanmış', () => {
    expect(occurrenceStatus({ ...o!, completedAt: '2026-12-01' }, '2027-01-01')).toBe('done')
    expect(occurrenceStatus({ ...o!, isSkipped: true }, '2027-01-01')).toBe('skipped')
  })
})

describe('summarizeCashflow', () => {
  it('beklenen, gerçekleşen, kalan ve net', () => {
    const list = buildOccurrences(
      [salary, rent],
      [record({ completedAt: '2026-12-01' })],
      '2026-12-01',
      '2026-12-31',
    )
    expect(summarizeCashflow(list)).toEqual({
      income: { expected: 5000000, done: 0, remaining: 5000000 },
      expense: { expected: 2000000, done: 2000000, remaining: 0 },
      net: 3000000,
    })
  })
})
