import { describe, expect, it } from 'vitest'
import type { Category } from '../cashflow'
import { quickExpenseDraft } from '../quickExpense'

const today = '2026-12-01'
const categories: Category[] = [
  { id: 'c1', name: 'Market', color: '#000', kind: 'expense', sortOrder: 0 },
]
const input = { amount: 65000, name: '  Migros ', categoryId: null, date: '2026-12-01' }

describe('quickExpenseDraft', () => {
  it('ödenmiş tek seferlik gider taslağı üretir', () => {
    expect(quickExpenseDraft(input, categories, today)).toEqual({
      draft: {
        kind: 'expense',
        name: 'Migros',
        amount: 65000,
        categoryId: null,
        isActive: true,
        notes: null,
        rule: { frequency: 'once', interval: 1, startDate: '2026-12-01', endDate: null },
      },
    })
  })

  it('ad boşsa kategori adını, o da yoksa "Harcama"yı kullanır', () => {
    const withCat = quickExpenseDraft({ ...input, name: ' ', categoryId: 'c1' }, categories, today)
    expect('draft' in withCat && withCat.draft.name).toBe('Market')
    const bare = quickExpenseDraft({ ...input, name: '' }, categories, today)
    expect('draft' in bare && bare.draft.name).toBe('Harcama')
  })

  it('tutarsız ve ileri tarihli girişi reddeder', () => {
    expect(quickExpenseDraft({ ...input, amount: null }, categories, today)).toEqual({
      error: 'Tutarı gir.',
    })
    expect(quickExpenseDraft({ ...input, amount: 0 }, categories, today)).toEqual({
      error: 'Tutarı gir.',
    })
    expect(quickExpenseDraft({ ...input, date: '' }, categories, today)).toEqual({
      error: 'Tarihi seç.',
    })
    expect(quickExpenseDraft({ ...input, date: '2026-12-02' }, categories, today)).toEqual({
      error: 'İleri bir tarih seçilemez.',
    })
  })
})
