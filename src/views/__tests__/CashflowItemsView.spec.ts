import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { CashflowItem } from '@/domain/cashflow'

vi.mock('@/data/cashflow', () => ({}))
vi.mock('@/data/categories', () => ({}))
vi.stubGlobal(
  'matchMedia',
  vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn<() => void>(),
    removeEventListener: vi.fn<() => void>(),
  })),
)

const { useCashflowStore } = await import('@/stores/cashflow')
const { useCategoriesStore } = await import('@/stores/categories')
const { default: CashflowItemsView } = await import('../CashflowItemsView.vue')

const item = (
  name: string,
  kind: 'income' | 'expense',
  startDate: string,
  frequency: 'monthly' | 'once' = 'monthly',
): CashflowItem => ({
  id: name,
  kind,
  name,
  amount: 100000,
  categoryId: null,
  rule: { frequency, interval: 1, startDate, endDate: null },
  isActive: true,
  notes: null,
})

describe('CashflowItemsView', () => {
  it('tek seferlikleri en altta, en yenisi üstte ayrı bölümde gösterir', async () => {
    setActivePinia(createPinia())
    const Stub = { template: '<div />' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'cashflow-items', component: Stub },
        { path: '/yeni', name: 'cashflow-new', component: Stub },
        { path: '/kayit/:id', name: 'cashflow-edit', component: Stub },
      ],
    })
    await router.push('/')
    const store = useCashflowStore()
    store.items = [
      item('Migros', 'expense', '2026-11-20', 'once'),
      item('Maaş', 'income', '2026-01-15'),
      item('Yakıt', 'expense', '2026-11-28', 'once'),
      item('Kira', 'expense', '2026-01-01'),
    ]
    store.loaded = true
    vi.spyOn(store, 'load').mockResolvedValue()
    const categories = useCategoriesStore()
    categories.loaded = true
    vi.spyOn(categories, 'load').mockResolvedValue()

    const wrapper = mount(CashflowItemsView, { global: { plugins: [router] } })
    await flushPromises()

    const sections = wrapper.findAll('section')
    expect(sections.map((s) => s.get('h2').text())).toEqual([
      'Gelirler',
      'Giderler',
      'Tek seferlik',
    ])
    const names = (i: number) => sections[i]!.findAll('li .font-medium').map((el) => el.text())
    expect(names(1)).toEqual(['Kira'])
    expect(names(2)).toEqual(['Yakıt', 'Migros'])
  })
})
