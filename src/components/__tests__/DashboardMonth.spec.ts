import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { Debt } from '@/domain/debt'
import type { CashflowItem } from '@/domain/cashflow'
import { addDays, shiftYearMonth, todayInIstanbul, toYearMonth } from '@/domain/dates'

vi.mock('@/data/debts', () => ({}))
vi.mock('@/data/cashflow', () => ({}))
vi.mock('@/data/categories', () => ({}))
vi.mock('vue-router', async (orig) => ({
  ...(await orig<typeof import('vue-router')>()),
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ replace: vi.fn<() => void>() }),
}))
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
const { default: DashboardMonth } = await import('../DashboardMonth.vue')
const { default: PaymentRow } = await import('../PaymentRow.vue')
const { default: PaydayCard } = await import('../PaydayCard.vue')
const { default: DashboardView } = await import('@/views/DashboardView.vue')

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

  it('işaretlenen yaklaşan satır listede kalır ve geri alınabilir', async () => {
    const { wrapper, markPaid } = setup()
    markPaid.mockImplementation(async (id: string) => {
      const debts = useDebtsStore()
      const inst = debts.debts[0]!.installments.find((i) => i.id === id)!
      debts.debts = [
        {
          ...debts.debts[0]!,
          installments: [{ ...inst, paidAt: today, paidAmount: inst.amount }],
        },
      ]
    })
    await wrapper.get('button[aria-label="Kredi: ödendi işaretle"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('button[aria-label="Kredi: işareti geri al"]').exists()).toBe(true)
  })

  it('ödeme satırı: farklı tutarla ödenmiş taksitte işaret kaldırmadan önce onay ister', async () => {
    const debts = useDebtsStore()
    const unpaid = vi.spyOn(debts, 'markUnpaid').mockResolvedValue()
    const partial = { ...loan.installments[0]!, paidAt: today, paidAmount: 300000 }
    const entryRow = mount(PaymentRow, {
      props: {
        entry: {
          key: 'inst:i1',
          source: 'installment',
          direction: 'out',
          title: 'Kredi',
          dueDate: today,
          amount: 410000,
          settledAt: today,
          settledAmount: 300000,
          debtId: 'd1',
          installment: partial,
        },
      },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    const confirm = vi.fn<(message?: string) => boolean>().mockReturnValueOnce(false)
    vi.stubGlobal('confirm', confirm)
    await entryRow.get('button[aria-label="Kredi: işareti geri al"]').trigger('click')
    expect(confirm).toHaveBeenCalledOnce()
    expect(unpaid).not.toHaveBeenCalled()
  })

  it('Özet: veri yüklenemezse rakam yerine hata kartı gösterir', async () => {
    vi.spyOn(useDebtsStore(), 'load').mockRejectedValue(new Error('ağ hatası'))
    vi.spyOn(useCashflowStore(), 'load').mockResolvedValue()
    vi.spyOn(useCategoriesStore(), 'load').mockResolvedValue()
    const view = mount(DashboardView, {
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    await flushPromises()
    expect(view.text()).toContain('Tekrar dene')
    expect(view.text()).not.toContain('Ay sonunda')
  })

  it("geçmiş ayda etiket 'Ay sonunda kalan'", () => {
    const { wrapper } = setup(shiftYearMonth(month, -1))
    expect(wrapper.text()).toContain('Ay sonunda kalan')
  })
})

describe('Maaşa kadar kartı', () => {
  beforeEach(() => setActivePinia(createPinia()))

  const once = (
    id: string,
    kind: 'income' | 'expense',
    amount: number,
    date: string,
    categoryId: string | null = null,
  ): CashflowItem => ({
    ...item(id, kind, amount),
    categoryId,
    rule: { frequency: 'once', interval: 1, startDate: date, endDate: null },
  })

  function mountCard({ withSalary = true, overdue = false, m = month } = {}) {
    const debts = useDebtsStore()
    const installments = [...loan.installments]
    if (overdue)
      installments.push({
        id: 'i0',
        seq: 0,
        dueDate: addDays(today, -3),
        amount: 120000,
        paidAt: null,
        paidAmount: null,
      })
    debts.debts = [{ ...loan, installments }]
    debts.loaded = true
    const cashflow = useCashflowStore()
    cashflow.items = [
      once('Maaş', 'income', 4000000, addDays(today, 10), withSalary ? 'c-maas' : null),
      once('Kira', 'expense', 1500000, addDays(today, 2)),
      once('Sonra', 'expense', 999900, addDays(today, 10)),
    ]
    cashflow.loaded = true
    const categories = useCategoriesStore()
    categories.categories = [
      { id: 'c-maas', name: 'Maaş', color: '#10b981', kind: 'income', sortOrder: 0 },
    ]
    categories.loaded = true
    return mount(DashboardMonth, {
      props: { month: m },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
  }

  it('maaşa kadar kartı: tarih, gün ve toplam (maaş günü hariç)', () => {
    const card = mountCard().getComponent(PaydayCard)
    expect(card.text()).toContain('Maaşa kadar')
    expect(card.text()).toContain('(10 gün)')
    expect(card.text()).toContain('₺19.100,00')
    expect(card.text()).not.toContain('gecikmiş')
  })

  it("maaş kaydı yoksa 'Maaş günü bilinmiyor' notu", () => {
    const card = mountCard({ withSalary: false }).getComponent(PaydayCard)
    expect(card.text()).toContain('Maaş günü bilinmiyor')
  })

  it('kalemler varsayılan kapalı, "Kalemleri göster" ile açılır', async () => {
    const card = mountCard().getComponent(PaydayCard)
    expect(card.findAllComponents(PaymentRow)).toHaveLength(0)
    await card.get('button[aria-expanded="false"]').trigger('click')
    expect(card.findAllComponents(PaymentRow)).toHaveLength(2)
    expect(card.text()).toContain('Kalemleri gizle')
  })

  it('gecikmiş varsa "gecikmiş" notu ve toplama dahil', () => {
    const card = mountCard({ overdue: true }).getComponent(PaydayCard)
    expect(card.text()).toContain('₺20.300,00')
    expect(card.text()).toContain('₺1.200,00 gecikmiş')
  })

  it('geçmiş ay seçiliyken kart yok', () => {
    const wrapper = mountCard({ m: shiftYearMonth(month, -1) })
    expect(wrapper.findComponent(PaydayCard).exists()).toBe(false)
  })
})
