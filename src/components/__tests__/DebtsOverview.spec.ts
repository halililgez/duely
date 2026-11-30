import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { Debt } from '@/domain/debt'
import { addMonths, todayInIstanbul } from '@/domain/dates'

vi.mock('@/data/debts', () => ({}))
vi.stubGlobal(
  'matchMedia',
  vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn<() => void>(),
    removeEventListener: vi.fn<() => void>(),
  })),
)

const { useDebtsStore } = await import('@/stores/debts')
const { default: DebtsOverview } = await import('../DebtsOverview.vue')

function debt(count: number): Debt {
  const first = addMonths(todayInIstanbul(), 1)
  return {
    id: `d${count}`,
    name: `Borç ${count}`,
    type: 'credit_card',
    creditor: null,
    principal: null,
    installmentCount: count,
    installmentAmount: 100000,
    firstDueDate: first,
    paymentDay: Number(first.slice(8, 10)),
    shiftWeekend: false,
    notes: null,
    isArchived: false,
    createdAt: '2026-01-01',
    installments: Array.from({ length: count }, (_, i) => ({
      id: `i${i}`,
      seq: i + 1,
      dueDate: addMonths(first, i),
      amount: 100000,
      paidAt: null,
      paidAmount: null,
    })),
  }
}

describe('DebtsOverview', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('1 taksitli borç "Tek ödeme" olarak görünür', async () => {
    const store = useDebtsStore()
    store.debts = [debt(1), debt(3)]
    store.loaded = true
    vi.spyOn(store, 'load').mockResolvedValue()
    const wrapper = mount(DebtsOverview, { global: { stubs: { RouterLink: RouterLinkStub } } })
    await flushPromises()
    const cards = wrapper.findAll('li')
    const single = cards.find((c) => c.text().includes('Borç 1'))!
    const multi = cards.find((c) => c.text().includes('Borç 3'))!
    expect(single.text()).toContain('Tek ödeme')
    expect(single.text()).not.toContain('1/1 taksit')
    expect(single.text()).not.toContain('0/1 taksit')
    expect(multi.text()).toContain('0/3 taksit')
  })
})
