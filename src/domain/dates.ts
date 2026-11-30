/**
 * Tarih yardımcıları. Vade tarihleri her yerde 'YYYY-MM-DD' string'idir (`IsoDate`);
 * saat dilimi kaymasını önlemek için hesaplar UTC takvimi üzerinde yapılır.
 * "Bugün" her zaman Europe/Istanbul'a göredir.
 */
export type IsoDate = string

export const APP_TIME_ZONE = 'Europe/Istanbul'

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export function parseIso(date: IsoDate): { year: number; month: number; day: number } {
  const match = ISO_RE.exec(date)
  if (!match) throw new RangeError(`Geçersiz tarih: ${date}`)
  const [, y, m, d] = match
  const parts = { year: Number(y), month: Number(m), day: Number(d) }
  if (
    parts.month < 1 ||
    parts.month > 12 ||
    parts.day < 1 ||
    parts.day > daysInMonth(parts.year, parts.month)
  ) {
    throw new RangeError(`Geçersiz tarih: ${date}`)
  }
  return parts
}

export function toIso(year: number, month: number, day: number): IsoDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** month: 1-12 */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** İstanbul saatine göre bugünün tarihi. */
export function todayInIstanbul(now: Date = new Date()): IsoDate {
  // en-CA biçimi YYYY-MM-DD verir.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/**
 * `months` ay ekler ve günü `day`'e (verilmezse mevcut güne) ayarlar.
 * Ayda o gün yoksa ayın son günü kullanılır: 2026-01-31 + 1 ay → 2026-02-28.
 */
export function addMonths(date: IsoDate, months: number, day?: number): IsoDate {
  const { year, month, day: currentDay } = parseIso(date)
  const index = year * 12 + (month - 1) + months
  const newYear = Math.floor(index / 12)
  const newMonth = (index % 12) + 1
  const targetDay = Math.min(day ?? currentDay, daysInMonth(newYear, newMonth))
  return toIso(newYear, newMonth, targetDay)
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const { year, month, day } = parseIso(date)
  const d = new Date(Date.UTC(year, month - 1, day + days))
  return toIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}

/** b - a, gün cinsinden. */
export function diffDays(a: IsoDate, b: IsoDate): number {
  const pa = parseIso(a)
  const pb = parseIso(b)
  return Math.round(
    (Date.UTC(pb.year, pb.month - 1, pb.day) - Date.UTC(pa.year, pa.month - 1, pa.day)) /
      86_400_000,
  )
}

/** 0 = Pazar ... 6 = Cumartesi */
export function dayOfWeek(date: IsoDate): number {
  const { year, month, day } = parseIso(date)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

/** Cumartesi/Pazar ise sonraki pazartesiye kaydırır. */
export function shiftWeekendToMonday(date: IsoDate): IsoDate {
  const dow = dayOfWeek(date)
  if (dow === 6) return addDays(date, 2)
  if (dow === 0) return addDays(date, 1)
  return date
}

/** 'YYYY-MM' */
export type YearMonth = string

export function toYearMonth(date: IsoDate): YearMonth {
  return date.slice(0, 7)
}

const trDateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/** '2026-12-05' → '5 Ara 2026' */
export function formatTRDate(date: IsoDate): string {
  const { year, month, day } = parseIso(date)
  return trDateFormatter.format(new Date(Date.UTC(year, month - 1, day)))
}

const trMonthFormatter = new Intl.DateTimeFormat('tr-TR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** '2026-12' → 'Aralık 2026' */
export function formatTRMonth(ym: YearMonth): string {
  const [y, m] = ym.split('-').map(Number)
  return trMonthFormatter.format(new Date(Date.UTC(y!, m! - 1, 1)))
}

/** '2026-12' + 1 → '2027-01' */
export function shiftYearMonth(ym: YearMonth, months: number): YearMonth {
  return toYearMonth(addMonths(`${ym}-01`, months))
}

/** Ayın ilk ve son günü (dahil). */
export function monthRange(ym: YearMonth): { from: IsoDate; to: IsoDate } {
  const { year, month } = parseIso(`${ym}-01`)
  return { from: `${ym}-01`, to: toIso(year, month, daysInMonth(year, month)) }
}

export function isYearMonth(value: unknown): value is YearMonth {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

const trShortMonthFormatter = new Intl.DateTimeFormat('tr-TR', { month: 'short', timeZone: 'UTC' })

/** '2026-11' → 'Kas' */
export function formatTRMonthShort(ym: YearMonth): string {
  const [y, m] = ym.split('-').map(Number)
  return trShortMonthFormatter.format(new Date(Date.UTC(y!, m! - 1, 1))).replace('.', '')
}

/** Formda önerilen tarih: açık ay bu aysa bugün, değilse o ayda bugünün günü (ayda yoksa son gün). */
export function defaultDueDate(today: IsoDate, month: YearMonth | null): IsoDate {
  if (month === null || month === toYearMonth(today)) return today
  const { year, month: m } = parseIso(`${month}-01`)
  return toIso(year, m, Math.min(parseIso(today).day, daysInMonth(year, m)))
}
