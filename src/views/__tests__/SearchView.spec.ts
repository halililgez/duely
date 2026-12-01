import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Debt } from '@/domain/debt'
import type { CashflowItem } from '@/domain/cashflow'

vi.mock('@/data/debts', () => ({}))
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

const { useDebtsStore } = await import('@/stores/debts')
const { useCashflowStore } = await import('@/stores/cashflow')
const { useCategoriesStore } = await import('@/stores/categories')
const { useUiStore } = await import('@/stores/ui')
const { default: SearchView } = await import('../SearchView.vue')

const Stub = { template: '<div />' }

const loan: Debt = {
  id: 'd1',
  name: 'Konut kredisi',
  type: 'bank_loan',
  creditor: null,
  principal: null,
  installmentCount: 1,
  installmentAmount: 4120000,
  firstDueDate: '2099-01-10',
  paymentDay: 10,
  shiftWeekend: false,
  notes: null,
  isArchived: false,
  createdAt: '2026-01-01',
  installments: [
    { seq: 1, dueDate: '2099-01-10', amount: 4120000, paidAt: null, paidAmount: null },
  ],
}

const rent: CashflowItem = {
  id: 'i1',
  kind: 'expense',
  name: 'Kira',
  amount: 1500000,
  categoryId: 'c1',
  rule: { frequency: 'monthly', interval: 1, startDate: '2026-01-01', endDate: null },
  isActive: true,
  notes: null,
}

async function setup(url: string, opts: { loaded?: boolean; fail?: boolean } = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/ara', name: 'search', component: Stub },
      { path: '/borclar/:id', name: 'debt', component: Stub },
      { path: '/gelir-gider/kayit/:id', name: 'cashflow-edit', component: Stub },
    ],
  })
  await router.push(url)
  await router.isReady()
  const debts = useDebtsStore()
  debts.debts = [loan]
  debts.loaded = opts.loaded ?? true
  const debtsLoad = opts.fail
    ? vi.spyOn(debts, 'load').mockRejectedValue(new Error('Bağlantı yok'))
    : opts.loaded === false
      ? vi.spyOn(debts, 'load').mockReturnValue(new Promise(() => {}))
      : vi.spyOn(debts, 'load').mockResolvedValue()
  const cashflow = useCashflowStore()
  cashflow.items = [rent]
  cashflow.loaded = true
  vi.spyOn(cashflow, 'load').mockResolvedValue()
  const categories = useCategoriesStore()
  categories.categories = [
    { id: 'c1', name: 'Konut', color: '#000000', kind: 'expense', sortOrder: 0 },
  ]
  categories.loaded = true
  vi.spyOn(categories, 'load').mockResolvedValue()
  const wrapper = mount(SearchView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { wrapper, router, debtsLoad }
}

describe('SearchView', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('borç ve kalem sonuçlarını kendi sayfalarına bağlar', async () => {
    const { wrapper } = await setup('/ara?q=konut')
    expect(wrapper.text()).toContain('Borçlar')
    expect(wrapper.text()).toContain('Konut kredisi')
    expect(wrapper.text()).toContain('Gelir-Gider')
    expect(wrapper.text()).toContain('Aylık')
    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    expect(hrefs).toEqual(['/borclar/d1', '/gelir-gider/kayit/i1'])
  })

  it('boş sorguda ipucu, eşleşme yoksa "Sonuç yok"', async () => {
    const { wrapper } = await setup('/ara')
    expect(wrapper.text()).toContain('Borç ya da kayıt adı yaz')
    const second = await setup('/ara?q=zzz')
    expect(second.wrapper.text()).toContain('Sonuç yok')
  })

  it('yazınca URL replace ile güncellenir', async () => {
    const { wrapper, router } = await setup('/ara')
    const replace = vi.spyOn(router, 'replace')
    const push = vi.spyOn(router, 'push')
    await wrapper.find('input[type="search"]').setValue('kira')
    await flushPromises()
    expect(router.currentRoute.value.query.q).toBe('kira')
    expect(replace).toHaveBeenCalled()
    expect(push).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Kira')
  })

  it('rakam gizleme açıkken tutar görünmez', async () => {
    useUiStore().hideAmounts = true
    const { wrapper } = await setup('/ara?q=konut')
    expect(wrapper.text()).not.toContain('41.200')
    expect(wrapper.text()).not.toContain('15.000')
  })

  it('açılınca arama kutusu odaklanır', async () => {
    const { wrapper } = await setup('/ara')
    expect(document.activeElement).toBe(wrapper.find('input[type="search"]').element)
    wrapper.unmount()
  })

  it('veri yüklenirken "Sonuç yok" göstermez', async () => {
    const { wrapper } = await setup('/ara?q=zzz', { loaded: false })
    expect(wrapper.text()).not.toContain('Sonuç yok')
    expect(wrapper.text()).toContain('Yükleniyor')
    wrapper.unmount()
  })

  it('yükleme hatasında mesaj ve tekrar dene', async () => {
    const { wrapper, debtsLoad } = await setup('/ara?q=kira', { fail: true })
    expect(wrapper.text()).toContain('Tekrar dene')
    debtsLoad.mockClear()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Tekrar dene')!
      .trigger('click')
    expect(debtsLoad).toHaveBeenCalledWith(true)
    wrapper.unmount()
  })
})
