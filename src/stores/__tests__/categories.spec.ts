import { describe, expect, it, vi } from 'vitest'

vi.mock('@/data/categories', () => ({}))

const { SUGGESTED_CATEGORIES } = await import('../categories')

describe('SUGGESTED_CATEGORIES', () => {
  it('önerilenlerde Kredi kartı gider olarak var, Diğer sonda', () => {
    expect(SUGGESTED_CATEGORIES.find((c) => c.name === 'Kredi kartı')?.kind).toBe('expense')
    expect(SUGGESTED_CATEGORIES.at(-1)?.name).toBe('Diğer')
    const names = SUGGESTED_CATEGORIES.map((c) => c.name)
    expect(new Set(names).size).toBe(names.length)
  })
})
