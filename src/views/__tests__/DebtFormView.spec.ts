import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Debt } from '@/domain/debt'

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
const { default: DebtFormView } = await import('../DebtFormView.vue')

const Stub = { template: '<div />' }

async function setup(url: string, props: { id?: string } = {}, debts: Debt[] = []) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/borclar/yeni', name: 'debt-new', component: Stub },
      { path: '/borclar/:id', name: 'debt', component: Stub },
      { path: '/borclar/:id/duzenle', name: 'debt-edit', component: Stub },
    ],
  })
  await router.push(url)
  await router.isReady()
  const store = useDebtsStore()
  store.debts = debts
  store.loaded = true
  const save = vi.spyOn(store, 'save').mockResolvedValue('new-id')
  const wrapper = mount(DebtFormView, { props, global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, save }
}

const dateInput = (w: ReturnType<typeof mount>) =>
  w.find('input[type="date"]').element as HTMLInputElement
const button = (w: ReturnType<typeof mount>, text: string) =>
  w.findAll('button').find((b) => b.text() === text)!

async function fillSingle(w: ReturnType<typeof mount>) {
  await w.find('input[maxlength="100"]').setValue('Kart ekstresi')
  await w.find('#amount').setValue('1.500,00')
  await w.find('input[type="date"]').setValue('2027-01-20')
}

function oneInstallmentDebt(over: Partial<Debt> = {}): Debt {
  return {
    id: 'd1',
    name: 'Kısa kredi',
    type: 'bank_loan',
    creditor: null,
    principal: null,
    installmentCount: 1,
    installmentAmount: 100000,
    firstDueDate: '2026-12-10',
    paymentDay: 10,
    shiftWeekend: false,
    notes: null,
    isArchived: false,
    createdAt: '2026-11-01',
    installments: [
      { id: 'i1', seq: 1, dueDate: '2026-12-10', amount: 100000, paidAt: null, paidAmount: null },
    ],
    ...over,
  }
}

describe('DebtFormView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T09:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('?ay= ile açılınca tarih o aya gelir', async () => {
    const { wrapper } = await setup('/borclar/yeni?ay=2027-01')
    expect(dateInput(wrapper).value).toBe('2027-01-01')
  })

  it('geçersiz ?ay= bugünü kullanır', async () => {
    const { wrapper } = await setup('/borclar/yeni?ay=xyz')
    expect(dateInput(wrapper).value).toBe('2026-12-01')
  })

  it('Kredi kartı seçilince Tek ödeme açılır ve taksit alanları gizlenir', async () => {
    const { wrapper } = await setup('/borclar/yeni')
    await button(wrapper, 'Kredi kartı').trigger('click')
    expect(button(wrapper, 'Tek ödeme').attributes('aria-pressed')).toBe('true')
    expect(wrapper.text()).not.toContain('Taksit sayısı')
    expect(wrapper.text()).not.toContain('Daha önce ödenmiş')
    expect(wrapper.text()).toContain('Ödeme tarihi')
  })

  it('tek ödeme 1 taksitli borç olarak kaydedilir', async () => {
    const { wrapper, save } = await setup('/borclar/yeni')
    await button(wrapper, 'Kredi kartı').trigger('click')
    await fillSingle(wrapper)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(save).toHaveBeenCalledOnce()
    const [draft, plan] = save.mock.calls[0]!
    expect(draft).toMatchObject({
      type: 'credit_card',
      installmentCount: 1,
      paymentDay: 20,
      shiftWeekend: false,
      firstDueDate: '2027-01-20',
      installmentAmount: 150000,
    })
    expect(plan).toEqual([
      { seq: 1, dueDate: '2027-01-20', amount: 150000, paidAt: null, paidAmount: null },
    ])
  })

  it('taksitli alanlardaki eski değerler tek ödemeyi bozmaz', async () => {
    const { wrapper, save } = await setup('/borclar/yeni')
    await button(wrapper, 'Toplam tutar').trigger('click')
    const numbers = wrapper.findAll('input[type="number"]')
    await numbers[0]!.setValue(5)
    await numbers.at(-1)!.setValue(3)
    await button(wrapper, 'Tek ödeme').trigger('click')
    await fillSingle(wrapper)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    const [, plan] = save.mock.calls[0]!
    expect(plan).toEqual([
      { seq: 1, dueDate: '2027-01-20', amount: 150000, paidAt: null, paidAmount: null },
    ])
  })

  it('taksitliye geçince tür kredi kartı kalır', async () => {
    const { wrapper } = await setup('/borclar/yeni')
    await button(wrapper, 'Kredi kartı').trigger('click')
    await button(wrapper, 'Taksitli').trigger('click')
    expect(button(wrapper, 'Kredi kartı').attributes('aria-pressed')).toBe('true')
    expect(wrapper.text()).toContain('Taksit sayısı')
  })

  it('düzenlemede 1 taksitli borç Tek ödeme olarak açılır, plan değişmez', async () => {
    const { wrapper, save } = await setup('/borclar/d1/duzenle', { id: 'd1' }, [
      oneInstallmentDebt(),
    ])
    expect(button(wrapper, 'Tek ödeme').attributes('aria-pressed')).toBe('true')
    expect(dateInput(wrapper).value).toBe('2026-12-10')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(save.mock.calls[0]![1]).toBeNull()
  })

  it('düzenlemede Kredi kartı seçmek taksitli planı tek ödemeye çevirmez', async () => {
    const multi = oneInstallmentDebt({ installmentCount: 12 })
    const { wrapper } = await setup('/borclar/d1/duzenle', { id: 'd1' }, [multi])
    await button(wrapper, 'Kredi kartı').trigger('click')
    expect(button(wrapper, 'Taksitli').attributes('aria-pressed')).toBe('true')
  })

  it('zaten seçili Kredi kartına tekrar basmak Taksitli seçimini bozmaz', async () => {
    const { wrapper } = await setup('/borclar/yeni')
    await button(wrapper, 'Kredi kartı').trigger('click')
    await button(wrapper, 'Taksitli').trigger('click')
    await button(wrapper, 'Kredi kartı').trigger('click')
    expect(button(wrapper, 'Taksitli').attributes('aria-pressed')).toBe('true')
  })

  it('hafta sonu kaydırmalı eski 1 taksitli borç değişmeden kaydedilince plana dokunulmaz', async () => {
    const legacy = oneInstallmentDebt({
      firstDueDate: '2026-12-12',
      paymentDay: 31,
      shiftWeekend: true,
      installments: [
        { id: 'i1', seq: 1, dueDate: '2026-12-14', amount: 100000, paidAt: null, paidAmount: null },
      ],
    })
    const { wrapper, save } = await setup('/borclar/d1/duzenle', { id: 'd1' }, [legacy])
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(save.mock.calls[0]![1]).toBeNull()
    expect(save.mock.calls[0]![0]).toMatchObject({ paymentDay: 31, shiftWeekend: true })
  })
})
