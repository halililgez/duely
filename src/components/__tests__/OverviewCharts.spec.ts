import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { Burndown, FlowMonth } from '@/domain/charts'
import type { Debt } from '@/domain/debt'
import { todayInIstanbul, toYearMonth } from '@/domain/dates'

vi.mock('@/data/debts', () => ({}))
vi.mock('@/data/cashflow', () => ({}))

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
const { default: MonthlyFlowChart } = await import('../MonthlyFlowChart.vue')
const { default: DashboardOverview } = await import('../DashboardOverview.vue')
const { useDebtsStore } = await import('@/stores/debts')
const { useCashflowStore } = await import('@/stores/cashflow')

const burndown: Burndown = {
  start: 300000,
  points: [
    { month: '2026-11', remaining: 200000 },
    { month: '2026-12', remaining: 100000 },
    { month: '2027-01', remaining: 0 },
  ],
}

describe('DebtBurndownChart', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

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

const flow = (month: string, income: number, outflow: number): FlowMonth => ({
  month,
  income,
  outflow,
  leftover: income - outflow,
})

const months: FlowMonth[] = [
  flow('2026-09', 4000000, 1500000),
  flow('2026-10', 4000000, 4500000),
  flow('2026-11', 4000000, 1910000),
  flow('2026-12', 4000000, 1500000),
  flow('2027-01', 4000000, 1500000),
  flow('2027-02', 4000000, 1500000),
]

describe('MonthlyFlowChart', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('6 ay; bu ay seçili ve satırda rakamları', () => {
    const w = mount(MonthlyFlowChart, { props: { months, current: '2026-11' } })
    expect(w.text()).toContain('Aylık akış')
    const buttons = w.findAll('button')
    expect(buttons).toHaveLength(6)
    expect(buttons[2]!.attributes('aria-pressed')).toBe('true')
    expect(w.text()).toContain('Kasım 2026: Gelir ₺40.000,00 · Çıkış ₺19.100,00 · Kalan ₺20.900,00')
  })

  it('başka aya dokununca o ay gösterilir; eksi kalan kırmızı', async () => {
    const w = mount(MonthlyFlowChart, { props: { months, current: '2026-11' } })
    await w.findAll('button')[1]!.trigger('click')
    expect(w.findAll('button')[1]!.attributes('aria-pressed')).toBe('true')
    expect(w.text()).toContain('Ekim 2026: Gelir')
    expect(w.get('[data-test="leftover"]').classes()).toContain('text-red-600')
  })

  it('tüm değerler 0 ise boş metin, NaN yükseklik yok', () => {
    const zero = months.map((m) => flow(m.month, 0, 0))
    const w = mount(MonthlyFlowChart, { props: { months: zero, current: '2026-11' } })
    expect(w.text()).toContain('Bu aylarda gelir ya da gider yok.')
    for (const r of w.findAll('rect')) expect(r.attributes('height')).not.toContain('NaN')
  })
})

describe('DashboardOverview', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('iki grafik de görünür', () => {
    const today = todayInIstanbul()
    const debts = useDebtsStore()
    const loan: Debt = {
      id: 'd1',
      name: 'Kredi',
      type: 'bank_loan',
      creditor: null,
      principal: null,
      installmentCount: 1,
      installmentAmount: 410000,
      firstDueDate: today,
      paymentDay: 1,
      shiftWeekend: false,
      notes: null,
      isArchived: false,
      createdAt: '2026-01-01',
      installments: [
        { id: 'i1', seq: 1, dueDate: today, amount: 410000, paidAt: null, paidAmount: null },
      ],
    }
    debts.debts = [loan]
    debts.loaded = true
    const cashflow = useCashflowStore()
    cashflow.loaded = true
    const w = mount(DashboardOverview, { global: { stubs: { RouterLink: RouterLinkStub } } })
    expect(w.text()).toContain('Borç erimesi')
    expect(w.text()).toContain('Aylık akış')
    expect(w.findComponent(MonthlyFlowChart).props('current')).toBe(toYearMonth(today))
  })
})
