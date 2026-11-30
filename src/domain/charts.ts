import { monthBalance, type CalendarEntry } from './calendar'
import { monthRange, shiftYearMonth, toYearMonth, type IsoDate, type YearMonth } from './dates'
import type { Debt } from './debt'
import { sumKurus, type Kurus } from './money'

export interface Burndown {
  /** Bugün kalan toplam (gecikmiş dahil) */
  start: Kurus
  /** Bu aydan başlayarak her ay sonunda kalan; son nokta 0 */
  points: { month: YearMonth; remaining: Kurus }[]
}

/**
 * Taksitlerin zamanında ödeneceği varsayımıyla kalan borcun ay ay erimesi.
 * Arşivlenmiş borçlar ve ödenmiş (kısmi dahil) taksitler hesaba girmez.
 */
export function debtBurndown(debts: readonly Debt[], today: IsoDate): Burndown {
  const unpaid = debts
    .filter((d) => !d.isArchived)
    .flatMap((d) => d.installments)
    .filter((i) => i.paidAt === null)
  const start = sumKurus(unpaid.map((i) => i.amount))
  const points: Burndown['points'] = []
  if (start === 0) return { start, points }

  for (let month = toYearMonth(today); ; month = shiftYearMonth(month, 1)) {
    const end = monthRange(month).to
    const remaining = sumKurus(unpaid.filter((i) => i.dueDate > end).map((i) => i.amount))
    points.push({ month, remaining })
    if (remaining === 0) return { start, points }
  }
}

export interface FlowMonth {
  month: YearMonth
  income: Kurus
  /** Gider + taksit */
  outflow: Kurus
  leftover: Kurus
}

/** Bu ay dahil önceki 3 ve sonraki 3 ayın beklenen akışı (bilanço kartıyla aynı rakamlar). */
export function monthlyFlow(
  entries: readonly CalendarEntry[],
  month: YearMonth,
  today: IsoDate,
): FlowMonth[] {
  return [-2, -1, 0, 1, 2, 3].map((offset) => {
    const m = shiftYearMonth(month, offset)
    const b = monthBalance(entries, m, today)
    return {
      month: m,
      income: b.income.expected,
      outflow: b.expense.expected + b.installments.expected,
      leftover: b.leftover,
    }
  })
}
