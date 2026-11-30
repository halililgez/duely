import { describe, expect, it } from 'vitest'
import {
  describeRule,
  expandOccurrences,
  nextOccurrences,
  RecurrenceError,
  type RecurrenceRule,
} from '../recurrence'

const rule = (patch: Partial<RecurrenceRule>): RecurrenceRule => ({
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-01-15',
  endDate: null,
  ...patch,
})

describe('expandOccurrences — tek sefer', () => {
  it('yalnızca başlangıç tarihini aralıktaysa döner', () => {
    const r = rule({ frequency: 'once', startDate: '2026-12-05' })
    expect(expandOccurrences(r, '2026-12-01', '2026-12-31')).toEqual(['2026-12-05'])
    expect(expandOccurrences(r, '2027-01-01', '2027-01-31')).toEqual([])
  })
})

describe('expandOccurrences — aylık', () => {
  it('her ayın aynı günü', () => {
    expect(expandOccurrences(rule({}), '2026-01-01', '2026-04-30')).toEqual([
      '2026-01-15',
      '2026-02-15',
      '2026-03-15',
      '2026-04-15',
    ])
  })

  it('ayın 31i olmayan aylarda son gün; sonraki ayda 31e döner', () => {
    const r = rule({ startDate: '2026-01-31', dayOfMonth: 31 })
    expect(expandOccurrences(r, '2026-01-01', '2026-05-31')).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
      '2026-05-31',
    ])
  })

  it('ayın günü başlangıçtan farklıysa başlangıç ayındaki geçmiş gün atlanır', () => {
    // 20 Ocak'ta başlayan, her ayın 5'i olan kayıt → ilk tekrar 5 Şubat
    const r = rule({ startDate: '2026-01-20', dayOfMonth: 5 })
    expect(expandOccurrences(r, '2026-01-01', '2026-03-31')).toEqual(['2026-02-05', '2026-03-05'])
  })

  it('3 ayda bir', () => {
    const r = rule({ interval: 3 })
    expect(expandOccurrences(r, '2026-01-01', '2026-12-31')).toEqual([
      '2026-01-15',
      '2026-04-15',
      '2026-07-15',
      '2026-10-15',
    ])
  })

  it('bitiş tarihine kadar (dahil)', () => {
    const r = rule({ endDate: '2026-03-15' })
    expect(expandOccurrences(r, '2026-01-01', '2026-12-31')).toEqual([
      '2026-01-15',
      '2026-02-15',
      '2026-03-15',
    ])
  })

  it('başlangıçtan önceki aralık boş döner', () => {
    expect(expandOccurrences(rule({}), '2025-01-01', '2025-12-31')).toEqual([])
  })

  it('yıllar sonrasını da doğru ve hızlı hesaplar', () => {
    expect(expandOccurrences(rule({ interval: 2 }), '2046-01-01', '2046-03-31')).toEqual([
      '2046-01-15',
      '2046-03-15',
    ])
  })
})

describe('expandOccurrences — haftalık', () => {
  it('başlangıcın haftanın gününde her hafta', () => {
    // 2026-12-01 salı
    const r = rule({ frequency: 'weekly', startDate: '2026-12-01' })
    expect(expandOccurrences(r, '2026-12-01', '2026-12-31')).toEqual([
      '2026-12-01',
      '2026-12-08',
      '2026-12-15',
      '2026-12-22',
      '2026-12-29',
    ])
  })

  it('belirtilen güne kayar: cuma', () => {
    const r = rule({ frequency: 'weekly', startDate: '2026-12-01', dayOfWeek: 5 })
    expect(expandOccurrences(r, '2026-12-01', '2026-12-20')).toEqual([
      '2026-12-04',
      '2026-12-11',
      '2026-12-18',
    ])
  })

  it('2 haftada bir, aralığın ortasından başlayınca fazı korur', () => {
    const r = rule({ frequency: 'weekly', interval: 2, startDate: '2026-12-01' })
    expect(expandOccurrences(r, '2027-01-01', '2027-01-31')).toEqual(['2027-01-12', '2027-01-26'])
  })
})

describe('expandOccurrences — yıllık', () => {
  it('belirli ay ve gün', () => {
    const r = rule({ frequency: 'yearly', startDate: '2026-01-01', monthOfYear: 3, dayOfMonth: 10 })
    expect(expandOccurrences(r, '2026-01-01', '2028-12-31')).toEqual([
      '2026-03-10',
      '2027-03-10',
      '2028-03-10',
    ])
  })

  it('29 Şubat artık olmayan yıllarda 28 Şubat', () => {
    const r = rule({ frequency: 'yearly', startDate: '2028-02-29' })
    expect(expandOccurrences(r, '2028-01-01', '2030-12-31')).toEqual([
      '2028-02-29',
      '2029-02-28',
      '2030-02-28',
    ])
  })
})

describe('doğrulama', () => {
  it.each<[string, Partial<RecurrenceRule>]>([
    ['aralık 0', { interval: 0 }],
    ['bitiş başlangıçtan önce', { endDate: '2025-01-01' }],
    ['ayın günü 32', { dayOfMonth: 32 }],
    ['haftanın günü 7', { frequency: 'weekly', dayOfWeek: 7 }],
    ['ay 13', { frequency: 'yearly', monthOfYear: 13 }],
  ])('%s', (_, patch) => {
    expect(() => expandOccurrences(rule(patch), '2026-01-01', '2026-12-31')).toThrow(
      RecurrenceError,
    )
  })
})

describe('nextOccurrences', () => {
  it('bitişsiz kuralda istenen sayıda döner', () => {
    expect(nextOccurrences(rule({ frequency: 'yearly' }), '2026-06-01', 3)).toEqual([
      '2027-01-15',
      '2028-01-15',
      '2029-01-15',
    ])
  })

  it('bitişli kuralda eldekini döner, sonsuza gitmez', () => {
    expect(nextOccurrences(rule({ endDate: '2026-02-20' }), '2026-01-01', 10)).toEqual([
      '2026-01-15',
      '2026-02-15',
    ])
  })
})

describe('describeRule', () => {
  it.each<[Partial<RecurrenceRule>, string]>([
    [{}, 'Her ay, ayın 15. günü'],
    [{ interval: 3, dayOfMonth: 1 }, '3 ayda bir, ayın 1. günü'],
    [{ frequency: 'weekly', startDate: '2026-12-04' }, 'Her hafta Cuma'],
    [{ frequency: 'weekly', interval: 2, dayOfWeek: 1 }, '2 haftada bir Pazartesi'],
    [{ frequency: 'yearly', monthOfYear: 3, dayOfMonth: 10 }, 'Her yıl 10 Mart'],
    [{ frequency: 'once', startDate: '2026-12-05' }, 'Tek sefer · 5 Ara 2026'],
    [{ endDate: '2027-06-15' }, 'Her ay, ayın 15. günü · bitiş 15 Haz 2027'],
  ])('%o → %s', (patch, expected) => {
    expect(describeRule(rule(patch))).toBe(expected)
  })
})
