import {
  addDays,
  dayOfWeek as dayOfWeekOf,
  daysInMonth,
  diffDays,
  formatTRDate,
  parseIso,
  toIso,
  type IsoDate,
} from './dates'

export type Frequency = 'once' | 'weekly' | 'monthly' | 'yearly'

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  once: 'Tek sefer',
  weekly: 'Haftalık',
  monthly: 'Aylık',
  yearly: 'Yıllık',
}

export const WEEKDAY_LABELS = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
]
export const MONTH_LABELS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
]

export interface RecurrenceRule {
  frequency: Frequency
  /** Kaç periyotta bir (1 = her hafta/ay/yıl) */
  interval: number
  startDate: IsoDate
  /** Dahil; null = bitişsiz */
  endDate: IsoDate | null
  /** Aylık/yıllık: ayın günü (1-31, ayda yoksa son gün). Verilmezse başlangıç günü. */
  dayOfMonth?: number | null
  /** Haftalık: 0 = Pazar ... 6 = Cumartesi. Verilmezse başlangıcın günü. */
  dayOfWeek?: number | null
  /** Yıllık: 1-12. Verilmezse başlangıç ayı. */
  monthOfYear?: number | null
}

export class RecurrenceError extends RangeError {}

export function validateRule(rule: RecurrenceRule): void {
  parseIso(rule.startDate)
  if (rule.endDate !== null) {
    parseIso(rule.endDate)
    if (rule.endDate < rule.startDate) {
      throw new RecurrenceError('Bitiş tarihi başlangıçtan önce olamaz.')
    }
  }
  if (!Number.isInteger(rule.interval) || rule.interval < 1 || rule.interval > 52) {
    throw new RecurrenceError('Tekrar aralığı 1 ile 52 arasında olmalı.')
  }
  const { dayOfMonth, dayOfWeek, monthOfYear } = rule
  if (dayOfMonth != null && (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31)) {
    throw new RecurrenceError('Ayın günü 1 ile 31 arasında olmalı.')
  }
  if (dayOfWeek != null && (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6)) {
    throw new RecurrenceError('Haftanın günü geçersiz.')
  }
  if (
    monthOfYear != null &&
    (!Number.isInteger(monthOfYear) || monthOfYear < 1 || monthOfYear > 12)
  ) {
    throw new RecurrenceError('Ay 1 ile 12 arasında olmalı.')
  }
}

function monthDate(monthIndex: number, day: number): IsoDate {
  const year = Math.floor(monthIndex / 12)
  const month = (monthIndex % 12) + 1
  return toIso(year, month, Math.min(day, daysInMonth(year, month)))
}

/**
 * Kuralın [from, to] (dahil) aralığına düşen tarihlerini üretir.
 * Başlangıçtan önceki ve bitişten sonraki tarihler hiçbir zaman dönmez.
 */
export function expandOccurrences(rule: RecurrenceRule, from: IsoDate, to: IsoDate): IsoDate[] {
  validateRule(rule)
  const lower = from > rule.startDate ? from : rule.startDate
  const upper = rule.endDate !== null && rule.endDate < to ? rule.endDate : to
  if (lower > upper) return []

  const result: IsoDate[] = []
  const start = parseIso(rule.startDate)

  switch (rule.frequency) {
    case 'once':
      return rule.startDate >= lower && rule.startDate <= upper ? [rule.startDate] : []

    case 'weekly': {
      const dow = rule.dayOfWeek ?? dayOfWeekOf(rule.startDate)
      // İlk tekrar: başlangıçtan itibaren istenen haftanın gününe denk gelen ilk tarih.
      const first = addDays(rule.startDate, (dow - dayOfWeekOf(rule.startDate) + 7) % 7)
      const step = 7 * rule.interval
      // Aralığın başına atla.
      let k = Math.max(0, Math.floor(diffDays(first, lower) / step))
      for (
        let date = addDays(first, k * step);
        date <= upper;
        k++, date = addDays(first, k * step)
      ) {
        if (date >= lower) result.push(date)
      }
      return result
    }

    case 'monthly':
    case 'yearly': {
      const day = rule.dayOfMonth ?? start.day
      const startMonth =
        rule.frequency === 'yearly' ? (rule.monthOfYear ?? start.month) : start.month
      const step = rule.frequency === 'yearly' ? 12 * rule.interval : rule.interval
      const base = start.year * 12 + (startMonth - 1)
      const lowerParts = parseIso(lower)
      const lowerIndex = lowerParts.year * 12 + (lowerParts.month - 1)
      let k = Math.max(0, Math.floor((lowerIndex - base) / step) - 1)
      for (
        let date = monthDate(base + k * step, day);
        date <= upper;
        k++, date = monthDate(base + k * step, day)
      ) {
        if (date >= lower) result.push(date)
      }
      return result
    }
  }
}

/** Kuralın verilen tarihten (dahil) sonraki ilk `count` tekrarı. */
export function nextOccurrences(rule: RecurrenceRule, from: IsoDate, count: number): IsoDate[] {
  const result: IsoDate[] = []
  let windowStart = from
  // Pencereleri büyüterek ilerle (bitişsiz kurallar için sonsuz döngü yok).
  for (let i = 0; i < 20 && result.length < count; i++) {
    const windowEnd = addDays(windowStart, 400)
    for (const d of expandOccurrences(rule, windowStart, windowEnd)) {
      if (result.length < count) result.push(d)
    }
    if (rule.endDate !== null && windowEnd >= rule.endDate) break
    windowStart = addDays(windowEnd, 1)
  }
  return result
}

/** Kuralı Türkçe olarak özetler: "Her ay, ayın 15. günü" */
export function describeRule(rule: RecurrenceRule): string {
  const start = parseIso(rule.startDate)
  const n = rule.interval
  let text: string
  switch (rule.frequency) {
    case 'once':
      return `Tek sefer · ${formatTRDate(rule.startDate)}`
    case 'weekly': {
      const dow = WEEKDAY_LABELS[rule.dayOfWeek ?? dayOfWeekOf(rule.startDate)]
      text = n === 1 ? `Her hafta ${dow}` : `${n} haftada bir ${dow}`
      break
    }
    case 'monthly': {
      const day = rule.dayOfMonth ?? start.day
      text = `${n === 1 ? 'Her ay' : `${n} ayda bir`}, ayın ${day}. günü`
      break
    }
    case 'yearly': {
      const day = rule.dayOfMonth ?? start.day
      const month = MONTH_LABELS[(rule.monthOfYear ?? start.month) - 1]
      text = `${n === 1 ? 'Her yıl' : `${n} yılda bir`} ${day} ${month}`
      break
    }
  }
  return rule.endDate ? `${text} · bitiş ${formatTRDate(rule.endDate)}` : text
}
