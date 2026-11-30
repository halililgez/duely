/**
 * Para yardımcıları. Uygulama içinde tüm tutarlar KURUŞ cinsinden tam sayıdır (`Kurus`).
 * Float aritmetiği yapılmaz; veritabanı `numeric(14,2)` değerleri string/number olarak gelir
 * ve yalnızca sınırda kuruşa çevrilir.
 */
export type Kurus = number

const MAX_SAFE_KURUS = Number.MAX_SAFE_INTEGER

function assertKurus(value: number): Kurus {
  if (!Number.isSafeInteger(value) || Math.abs(value) > MAX_SAFE_KURUS) {
    throw new RangeError(`Geçersiz kuruş değeri: ${value}`)
  }
  return value
}

/**
 * Veritabanından gelen numeric değeri ("1234.5", "1234.56", 1234.56) kuruşa çevirir.
 * String yolu float'a hiç dokunmaz; number yolu 2 haneye yuvarlanmış değerler için güvenlidir.
 */
export function toKurus(value: string | number): Kurus {
  const text = typeof value === 'number' ? value.toFixed(2) : value.trim()
  const match = /^(-)?(\d+)(?:\.(\d{1,2})\d*)?$/.exec(text)
  if (!match) throw new RangeError(`Geçersiz tutar: ${value}`)
  const [, sign, whole, frac = ''] = match
  const kurus = Number(whole) * 100 + Number(frac.padEnd(2, '0'))
  return assertKurus(sign ? -kurus : kurus)
}

/** Kuruşu veritabanına yazılacak numeric string'e çevirir: 123456 → "1234.56" */
export function toDbAmount(kurus: Kurus): string {
  assertKurus(kurus)
  const sign = kurus < 0 ? '-' : ''
  const abs = Math.abs(kurus)
  return `${sign}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

/**
 * Kullanıcının yazdığı TR formatındaki tutarı kuruşa çevirir.
 * "1.234,56" · "1234,5" · "1234" · "1 234,56" · "₺1.234,56" kabul edilir. Geçersizse null.
 */
export function parseTRAmount(input: string): Kurus | null {
  const cleaned = input.replace(/[₺\s]/g, '').replace(/TL$/i, '')
  if (!/^-?(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(cleaned)) return null
  const normalized = cleaned.replace(/\./g, '').replace(',', '.')
  return toKurus(normalized)
}

const trFormatter = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 123456 → "₺1.234,56". `hidden` ise rakamlar maskelenir. */
export function formatTRY(kurus: Kurus, options: { hidden?: boolean } = {}): string {
  if (options.hidden) return '₺•••'
  // Bölme sonucu en fazla 2 ondalıklıdır; yalnızca gösterim için number'a çevrilir.
  return trFormatter.format(kurus / 100)
}

/**
 * Toplamı `count` eşit parçaya böler; kalan kuruş(lar) SON parçaya eklenir.
 * 100000 / 3 → [33333, 33333, 33334]
 */
export function splitEvenly(total: Kurus, count: number): Kurus[] {
  assertKurus(total)
  if (!Number.isInteger(count) || count < 1) throw new RangeError('Parça sayısı en az 1 olmalı')
  const base = Math.trunc(total / count)
  const parts = Array<Kurus>(count).fill(base)
  parts[count - 1] = total - base * (count - 1)
  return parts
}

export function sumKurus(values: readonly Kurus[]): Kurus {
  return assertKurus(values.reduce((acc, v) => acc + v, 0))
}
