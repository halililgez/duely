import { describe, expect, it } from 'vitest'
import { formatTRY, parseTRAmount, splitEvenly, sumKurus, toDbAmount, toKurus } from '../money'

describe('toKurus', () => {
  it.each([
    ['1234.56', 123456],
    ['1234.5', 123450],
    ['1234', 123400],
    ['0.01', 1],
    ['-12.30', -1230],
    [1234.56, 123456],
    [0.1 + 0.2, 30],
  ])('%s → %i', (input, expected) => {
    expect(toKurus(input)).toBe(expected)
  })

  it('geçersiz girdiyi reddeder', () => {
    expect(() => toKurus('abc')).toThrow(RangeError)
    expect(() => toKurus('1,5')).toThrow(RangeError)
  })
})

describe('toDbAmount', () => {
  it.each([
    [123456, '1234.56'],
    [5, '0.05'],
    [100, '1.00'],
    [-1230, '-12.30'],
    [0, '0.00'],
  ])('%i → %s', (input, expected) => {
    expect(toDbAmount(input)).toBe(expected)
  })

  it('toKurus ile gidiş-dönüş', () => {
    for (const k of [0, 1, 99, 100, 123456789, -42]) expect(toKurus(toDbAmount(k))).toBe(k)
  })
})

describe('parseTRAmount', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['1234,5', 123450],
    ['1234', 123400],
    ['1 234,56', 123456],
    ['₺1.234,56', 123456],
    ['250 TL', 25000],
    ['12.500.000', 1250000000],
  ])('%s → %i', (input, expected) => {
    expect(parseTRAmount(input)).toBe(expected)
  })

  it.each(['', 'abc', '1,234', '12,345', '1.23,4', '1,2,3'])('"%s" geçersiz', (input) => {
    expect(parseTRAmount(input)).toBeNull()
  })
})

describe('formatTRY', () => {
  it('tr-TR biçiminde yazar', () => {
    expect(formatTRY(123456)).toBe('₺1.234,56')
    expect(formatTRY(0)).toBe('₺0,00')
  })

  it('gizli modda maskeler', () => {
    expect(formatTRY(123456, { hidden: true })).toBe('₺•••')
  })
})

describe('splitEvenly', () => {
  it('kalan kuruşu son parçaya ekler', () => {
    expect(splitEvenly(100000, 3)).toEqual([33333, 33333, 33334])
  })

  it('tam bölünende eşit dağıtır', () => {
    expect(splitEvenly(120000, 12)).toEqual(Array(12).fill(10000))
  })

  it('parçaların toplamı her zaman toplama eşittir', () => {
    for (const [total, count] of [
      [1, 3],
      [999999, 7],
      [5000000, 36],
    ] as const) {
      expect(sumKurus(splitEvenly(total, count))).toBe(total)
    }
  })

  it('geçersiz parça sayısını reddeder', () => {
    expect(() => splitEvenly(100, 0)).toThrow(RangeError)
    expect(() => splitEvenly(100, 1.5)).toThrow(RangeError)
  })
})
