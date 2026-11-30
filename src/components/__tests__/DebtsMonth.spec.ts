import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { Debt } from '@/domain/debt'
import { todayInIstanbul, toYearMonth } from '@/domain/dates'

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
const { default: DebtsMonth } = await import('../DebtsMonth.vue')

const month = toYearMonth(todayInIstanbul())

function debt(): Debt {
  return {
    id: 'd1',
    name: 'İhtiyaç kredisi',
    type: 'bank_loan',
    creditor: null,
    principal: null,
    installmentCount: 1,
    installmentAmount: 520000,
    firstDueDate: `${month}-28`,
    paymentDay: 28,
    shiftWeekend: false,
    notes: null,
    isArchived: false,
    createdAt: '2026-01-01',
    installments: [
      { id: 'i1', seq: 1, dueDate: `${month}-28`, amount: 520000, paidAt: null, paidAmount: null },
    ],
  }
}

function setup(debts: Debt[]) {
  const store = useDebtsStore()
  store.debts = debts
  store.loaded = true
  vi.spyOn(store, 'load').mockResolvedValue()
  const markPaid = vi.spyOn(store, 'markPaid').mockResolvedValue()
  const wrapper = mount(DebtsMonth, {
    props: { month },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
  return { wrapper, markPaid }
}

describe('DebtsMonth', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('Ödendi düğmesi taksiti işaretler', async () => {
    const { wrapper, markPaid } = setup([debt()])
    await wrapper.get('button[aria-label="İhtiyaç kredisi: ödendi işaretle"]').trigger('click')
    expect(markPaid).toHaveBeenCalledWith('i1')
  })

  it('boş ayda mesaj gösterir', () => {
    const { wrapper } = setup([])
    expect(wrapper.text()).toContain('Bu ayda taksit yok.')
  })
})
