import { describe, expect, it, vi } from 'vitest'

vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({}) }))

const { default: router } = await import('../index')

describe('router', () => {
  it('/kartlar rotası tanımlı değil', () => {
    expect(router.getRoutes().some((r) => r.path === '/kartlar')).toBe(false)
    expect(router.hasRoute('cards')).toBe(false)
  })
})
