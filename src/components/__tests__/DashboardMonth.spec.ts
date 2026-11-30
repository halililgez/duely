import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { Debt } from '@/domain/debt'
import type { CashflowItem } from '@/domain/cashflow'
import { shiftYearMonth, todayInIstanbul, toYearMonth } from '@/domain/dates'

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

const { useDebtsStore } = await import('@/stores/debts')
const { useCashflowStore } = await import('@/stores/cashflow')
const { default: DashboardMonth } = await import('../DashboardMonth.vue')

const today = todayInIstanbul()
const month = toYearMonth(today)

const item = (id: string, kind: 'income' | 'expense', amount: number): CashflowItem => ({
  id,
  kind,
  name: id,
  amount,
  categoryId: null,
  rule: { frequency: 'once', interval: 1, startDate: `${month}-01`, endDate: null },
  isActive: true,
  notes: null,
})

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

function setup(m = month) {
  const debts = useDebtsStore()
  debts.debts = [loan]
  debts.loaded = true
  const cashflow = useCashflowStore()
  cashflow.items = [item('Maaş', 'income', 4000000), item('Kira', 'expense', 1500000)]
  cashflow.loaded = true
  const markPaid = vi.spyOn(debts, 'markPaid').mockResolvedValue()
  const wrapper = mount(DashboardMonth, {
    props: { month: m },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
  return { wrapper, markPaid }
}

describe('DashboardMonth', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('ay sonunda kalacak rakamını gösterir', () => {
    const { wrapper } = setup()
    expect(wrapper.text()).toContain('Ay sonunda kalacak')
    expect(wrapper.text()).toContain('₺20.900,00')
  })

  it('yaklaşan ödemede işaret taksiti ödendi yapar', async () => {
    const { wrapper, markPaid } = setup()
    await wrapper.get('button[aria-label="Kredi: ödendi işaretle"]').trigger('click')
    expect(markPaid).toHaveBeenCalledWith('i1')
  })

  it("geçmiş ayda etiket 'Ay sonunda kalan'", () => {
    const { wrapper } = setup(shiftYearMonth(month, -1))
    expect(wrapper.text()).toContain('Ay sonunda kalan')
  })
})
