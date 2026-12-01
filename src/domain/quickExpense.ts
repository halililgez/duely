import type { CashflowItem, Category } from './cashflow'
import type { IsoDate } from './dates'
import type { Kurus } from './money'

export interface QuickExpenseInput {
  amount: Kurus | null
  name: string
  categoryId: string | null
  date: IsoDate
}

/** Hızlı girilen harcama: o tarihte yapılmış tek seferlik gider. */
export function quickExpenseDraft(
  input: QuickExpenseInput,
  categories: readonly Category[],
  today: IsoDate,
): { draft: Omit<CashflowItem, 'id'> } | { error: string } {
  if (!input.amount || input.amount <= 0) return { error: 'Tutarı gir.' }
  if (!input.date) return { error: 'Tarihi seç.' }
  if (input.date > today) return { error: 'İleri bir tarih seçilemez.' }

  const category = categories.find((c) => c.id === input.categoryId)
  const name = input.name.trim() || category?.name || 'Harcama'
  return {
    draft: {
      kind: 'expense',
      name,
      amount: input.amount,
      categoryId: input.categoryId,
      rule: { frequency: 'once', interval: 1, startDate: input.date, endDate: null },
      isActive: true,
      notes: null,
    },
  }
}
