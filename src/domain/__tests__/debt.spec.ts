import { describe, expect, it } from 'vitest'
import {
  carryOverPayments,
  generateSchedule,
  installmentStatus,
  ScheduleError,
  summarizeDebt,
  type Installment,
  type ScheduleInput,
} from '../debt'

const base: ScheduleInput = {
  count: 3,
  firstDueDate: '2026-12-15',
  paymentDay: 15,
  shiftWeekend: false,
  amount: { kind: 'installment', value: 150000 },
}

describe('generateSchedule', () => {
  it('taksit tutarından aylık plan üretir', () => {
    expect(generateSchedule(base)).toEqual([
      { seq: 1, dueDate: '2026-12-15', amount: 150000, paidAt: null, paidAmount: null },
      { seq: 2, dueDate: '2027-01-15', amount: 150000, paidAt: null, paidAmount: null },
      { seq: 3, dueDate: '2027-02-15', amount: 150000, paidAt: null, paidAmount: null },
    ])
  })

  it('toplam tutarı böler, kalan kuruşu son taksite ekler', () => {
    const plan = generateSchedule({ ...base, amount: { kind: 'total', value: 100000 } })
    expect(plan.map((i) => i.amount)).toEqual([33333, 33333, 33334])
  })

  it('ilk tarih ödeme gününden farklıysa sonrakiler ödeme gününe oturur', () => {
    const plan = generateSchedule({ ...base, firstDueDate: '2026-12-03', paymentDay: 20 })
    expect(plan.map((i) => i.dueDate)).toEqual(['2026-12-03', '2027-01-20', '2027-02-20'])
  })

  it('ayda olmayan ödeme günü ayın son gününe çekilir, sonraki ayda geri döner', () => {
    const plan = generateSchedule({
      ...base,
      count: 4,
      firstDueDate: '2027-01-31',
      paymentDay: 31,
    })
    expect(plan.map((i) => i.dueDate)).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
    ])
  })

  it('artık yılda şubat 29 olur', () => {
    const plan = generateSchedule({ ...base, count: 2, firstDueDate: '2028-01-30', paymentDay: 30 })
    expect(plan[1]!.dueDate).toBe('2028-02-29')
  })

  it('hafta sonu kaydırma açıkken pazartesiye kaydırır', () => {
    // 2026-12-05 cumartesi, 2027-01-05 salı, 2027-02-05 cuma
    const plan = generateSchedule({
      ...base,
      firstDueDate: '2026-12-05',
      paymentDay: 5,
      shiftWeekend: true,
    })
    expect(plan.map((i) => i.dueDate)).toEqual(['2026-12-07', '2027-01-05', '2027-02-05'])
  })

  it('kaydırma bir sonraki ayın tarihini etkilemez (nominal günden hesaplanır)', () => {
    // 2027-02-28 pazar → 2027-03-01; mart yine 28'i olmalı
    const plan = generateSchedule({
      ...base,
      count: 2,
      firstDueDate: '2027-02-28',
      paymentDay: 28,
      shiftWeekend: true,
    })
    expect(plan.map((i) => i.dueDate)).toEqual(['2027-03-01', '2027-03-29'])
  })

  it('ödenmiş taksit sayısı kadar taksiti ödendi işaretler', () => {
    const plan = generateSchedule({ ...base, paidCount: 2 })
    expect(plan.map((i) => [i.paidAt, i.paidAmount])).toEqual([
      ['2026-12-15', 150000],
      ['2027-01-15', 150000],
      [null, null],
    ])
  })

  it('yıl sınırını ve uzun vadeyi doğru üretir', () => {
    const plan = generateSchedule({
      ...base,
      count: 120,
      firstDueDate: '2026-12-10',
      paymentDay: 10,
    })
    expect(plan).toHaveLength(120)
    expect(plan[plan.length - 1]!.dueDate).toBe('2036-11-10')
  })

  it.each<[string, Partial<ScheduleInput>]>([
    ['taksit sayısı 0', { count: 0 }],
    ['taksit sayısı ondalık', { count: 2.5 }],
    ['taksit sayısı çok büyük', { count: 601 }],
    ['ödeme günü 0', { paymentDay: 0 }],
    ['ödeme günü 32', { paymentDay: 32 }],
    ['tutar 0', { amount: { kind: 'installment', value: 0 } }],
    ['tutar negatif', { amount: { kind: 'total', value: -5 } }],
    ['toplam taksit sayısından az kuruş', { amount: { kind: 'total', value: 2 } }],
    ['ödenmiş sayısı fazla', { paidCount: 4 }],
  ])('geçersiz girdi: %s', (_, patch) => {
    expect(() => generateSchedule({ ...base, ...patch })).toThrow(ScheduleError)
  })
})

describe('carryOverPayments', () => {
  it('sıra numarasına göre ödemeleri taşır, fazlalıkları düşürür', () => {
    const old = generateSchedule({ ...base, count: 4, paidCount: 3 })
    old[1] = { ...old[1]!, paidAt: '2027-01-10', paidAmount: 140000 }
    const next = generateSchedule({
      ...base,
      count: 2,
      amount: { kind: 'installment', value: 200000 },
    })
    const merged = carryOverPayments(next, old)
    expect(merged.map((i) => [i.seq, i.amount, i.paidAt, i.paidAmount])).toEqual([
      [1, 200000, '2026-12-15', 150000],
      [2, 200000, '2027-01-10', 140000],
    ])
  })
})

describe('installmentStatus', () => {
  const inst: Installment = {
    seq: 1,
    dueDate: '2026-12-15',
    amount: 1,
    paidAt: null,
    paidAmount: null,
  }
  it.each([
    ['2026-12-14', 'upcoming'],
    ['2026-12-15', 'due_today'],
    ['2026-12-16', 'overdue'],
  ])('bugün %s → %s', (today, expected) => {
    expect(installmentStatus(inst, today)).toBe(expected)
  })
  it('ödenmişse gecikmiş sayılmaz', () => {
    expect(installmentStatus({ ...inst, paidAt: '2026-12-20', paidAmount: 1 }, '2027-01-01')).toBe(
      'paid',
    )
  })
})

describe('summarizeDebt', () => {
  it('kalan, ödenen, gecikmiş ve ilerlemeyi hesaplar', () => {
    const plan = generateSchedule({ ...base, count: 4, paidCount: 1 })
    plan[0] = { ...plan[0]!, paidAmount: 149000 } // eksik ödenmiş ama ödendi sayılır
    const s = summarizeDebt(plan, '2027-01-20')
    expect(s).toMatchObject({
      total: 600000,
      paid: 149000,
      remaining: 450000,
      paidCount: 1,
      remainingCount: 3,
      overdueCount: 1,
      overdueAmount: 150000,
      endDate: '2027-03-15',
      progress: 0.25,
      isClosed: false,
    })
    expect(s.next?.seq).toBe(2)
  })

  it('tümü ödenince kapanır', () => {
    const s = summarizeDebt(generateSchedule({ ...base, paidCount: 3 }), '2026-01-01')
    expect(s.isClosed).toBe(true)
    expect(s.remaining).toBe(0)
    expect(s.next).toBeNull()
    expect(s.progress).toBe(1)
  })

  it('tarihi elle öne alınmış taksiti "sonraki" olarak gösterir', () => {
    const plan = generateSchedule(base)
    plan[2] = { ...plan[2]!, dueDate: '2026-12-01' }
    expect(summarizeDebt(plan, '2026-11-30').next?.seq).toBe(3)
  })
})
