import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  dayOfWeek,
  defaultDueDate,
  diffDays,
  formatTRDate,
  formatTRMonth,
  formatTRMonthShort,
  isYearMonth,
  monthRange,
  parseIso,
  shiftWeekendToMonday,
  shiftYearMonth,
  todayInIstanbul,
} from '../dates'

describe('parseIso', () => {
  it('geçersiz tarihleri reddeder', () => {
    expect(() => parseIso('2026-02-30')).toThrow(RangeError)
    expect(() => parseIso('2026-13-01')).toThrow(RangeError)
    expect(() => parseIso('26-1-1')).toThrow(RangeError)
  })
})

describe('todayInIstanbul', () => {
  it('UTC gece yarısından önce İstanbul ertesi güne geçmiş olur', () => {
    // 2026-11-30 22:30 UTC = 2026-12-01 01:30 İstanbul (UTC+3)
    expect(todayInIstanbul(new Date('2026-11-30T22:30:00Z'))).toBe('2026-12-01')
    expect(todayInIstanbul(new Date('2026-11-30T20:59:00Z'))).toBe('2026-11-30')
  })
})

describe('addMonths', () => {
  it.each([
    ['2026-01-15', 1, undefined, '2026-02-15'],
    ['2026-01-31', 1, undefined, '2026-02-28'],
    ['2028-01-31', 1, undefined, '2028-02-29'],
    ['2026-11-10', 2, undefined, '2027-01-10'],
    ['2026-03-31', -1, undefined, '2026-02-28'],
    ['2026-01-05', 1, 31, '2026-02-28'],
    ['2026-01-05', 2, 31, '2026-03-31'],
    ['2026-12-01', 12, 15, '2027-12-15'],
  ])('%s + %i ay (gün %s) → %s', (date, months, day, expected) => {
    expect(addMonths(date, months, day)).toBe(expected)
  })
})

describe('addDays / diffDays', () => {
  it('ay ve yıl sınırını geçer', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('gün farkını hesaplar', () => {
    expect(diffDays('2026-11-30', '2026-12-05')).toBe(5)
    expect(diffDays('2026-12-05', '2026-11-30')).toBe(-5)
    // Türkiye'de yaz saati yok ama UTC tabanlı hesap her bölgede doğru kalmalı
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2)
  })
})

describe('shiftWeekendToMonday', () => {
  it('cumartesi ve pazarı pazartesiye kaydırır', () => {
    expect(dayOfWeek('2026-12-05')).toBe(6)
    expect(shiftWeekendToMonday('2026-12-05')).toBe('2026-12-07')
    expect(shiftWeekendToMonday('2026-12-06')).toBe('2026-12-07')
  })

  it('hafta içini değiştirmez', () => {
    expect(shiftWeekendToMonday('2026-12-04')).toBe('2026-12-04')
  })
})

describe('Türkçe biçimlendirme', () => {
  it('tarih ve ay adı', () => {
    expect(formatTRDate('2026-12-05')).toBe('5 Ara 2026')
    expect(formatTRMonth('2026-12')).toBe('Aralık 2026')
  })
})

describe('ay yardımcıları', () => {
  it('shiftYearMonth yıl sınırını geçer', () => {
    expect(shiftYearMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftYearMonth('2026-01', -1)).toBe('2025-12')
  })
  it('monthRange ayın son gününü bilir', () => {
    expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  })
  it('isYearMonth', () => {
    expect(isYearMonth('2026-12')).toBe(true)
    expect(isYearMonth('2026-13')).toBe(false)
    expect(isYearMonth(undefined)).toBe(false)
  })
})

describe('formatTRMonthShort', () => {
  it('kısa ay adı', () => {
    expect(formatTRMonthShort('2026-11')).toBe('Kas')
    expect(formatTRMonthShort('2027-01')).toBe('Oca')
  })
})

describe('defaultDueDate', () => {
  it('ay yoksa ya da bu aysa bugün', () => {
    expect(defaultDueDate('2026-12-01', null)).toBe('2026-12-01')
    expect(defaultDueDate('2026-12-01', '2026-12')).toBe('2026-12-01')
  })
  it('başka ayda bugünün günü', () => {
    expect(defaultDueDate('2026-12-01', '2027-01')).toBe('2027-01-01')
    expect(defaultDueDate('2026-12-15', '2026-10')).toBe('2026-10-15')
  })
  it('ayda o gün yoksa ayın son günü', () => {
    expect(defaultDueDate('2027-01-31', '2027-02')).toBe('2027-02-28')
  })
})
