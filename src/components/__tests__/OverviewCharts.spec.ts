import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { Burndown } from '@/domain/charts'

vi.stubGlobal(
  'matchMedia',
  vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn<() => void>(),
    removeEventListener: vi.fn<() => void>(),
  })),
)

const { useUiStore } = await import('@/stores/ui')
const { default: DebtBurndownChart } = await import('../DebtBurndownChart.vue')

const burndown: Burndown = {
  start: 300000,
  points: [
    { month: '2026-11', remaining: 200000 },
    { month: '2026-12', remaining: 100000 },
    { month: '2027-01', remaining: 0 },
  ],
}

describe('DebtBurndownChart', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('bugünkü kalan, borçsuzluk ayı ve geçerli eğri', () => {
    const w = mount(DebtBurndownChart, { props: { data: burndown } })
    expect(w.text()).toContain('Borç erimesi')
    expect(w.text()).toContain('₺3.000,00')
    expect(w.text()).toContain('Ocak 2027 borçsuz')
    expect(w.find('svg[role="img"]').exists()).toBe(true)
    for (const p of w.findAll('path')) expect(p.attributes('d')).not.toContain('NaN')
  })

  it('tek ay noktasında da eğri çizilir', () => {
    const w = mount(DebtBurndownChart, {
      props: { data: { start: 70000, points: [{ month: '2026-11', remaining: 0 }] } },
    })
    expect(w.text()).toContain('Kasım 2026 borçsuz')
    for (const p of w.findAll('path')) expect(p.attributes('d')).not.toContain('NaN')
  })

  it("aktif borç yoksa 'Aktif borç yok.'", () => {
    const w = mount(DebtBurndownChart, { props: { data: { start: 0, points: [] } } })
    expect(w.text()).toContain('Aktif borç yok.')
    expect(w.find('svg').exists()).toBe(false)
  })

  it('rakam gizlemede tutar görünmez', () => {
    useUiStore().hideAmounts = true
    const w = mount(DebtBurndownChart, { props: { data: burndown } })
    expect(w.text()).not.toContain('3.000')
    expect(w.find('svg').attributes('aria-label')).not.toContain('3.000')
  })
})
