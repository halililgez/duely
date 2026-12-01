import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

vi.mock('@/data/cashflow', () => ({}))
vi.mock('@/data/categories', () => ({}))
vi.mock('@/data/debts', () => ({}))
vi.mock('@/data/supabase', () => ({ supabase: {} }))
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
const { useUiStore } = await import('@/stores/ui')
const { default: QuickAddButton } = await import('../QuickAddButton.vue')

let wrapper: ReturnType<typeof mount> | null = null

function setup() {
  const categories = useCategoriesStore()
  categories.categories = [
    { id: 'c1', name: 'Market', color: '#0a0', kind: 'expense', sortOrder: 0 },
    { id: 'c2', name: 'Maaş', color: '#00a', kind: 'income', sortOrder: 1 },
  ]
  categories.loaded = true
  const cashflow = useCashflowStore()
  const spy = vi.spyOn(cashflow, 'addQuickExpense')
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', name: 'categories', component: { template: '<div />' } }],
  })
  wrapper = mount(QuickAddButton, { global: { plugins: [router] }, attachTo: document.body })
  return { spy }
}

const dialog = () => document.querySelector('[role="dialog"]')
const q = <T extends Element>(sel: string) => document.querySelector(sel) as T | null

async function open() {
  await wrapper!.get('button[aria-label="Harcama ekle"]').trigger('click')
  await flushPromises()
}

async function type(sel: string, value: string) {
  const el = q<HTMLInputElement>(sel)!
  el.value = value
  el.dispatchEvent(new Event('input'))
  await flushPromises()
}

async function clickText(text: string) {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!
  btn.click()
  await flushPromises()
}

describe('QuickAddButton', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T09:00:00Z'))
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
    vi.useRealTimers()
  })

  it('düğmeye basınca form açılır, tutar kutusu odakta, tarih bugün', async () => {
    setup()
    await open()
    expect(dialog()?.getAttribute('aria-label')).toBe('Harcama ekle')
    expect(document.activeElement?.id).toBe('quick-amount')
    const date = q<HTMLInputElement>('input[type="date"]')!
    expect(date.value).toBe('2026-12-01')
    expect(date.getAttribute('max')).toBe('2026-12-01')
  })

  it('yalnızca gider kategorilerini gösterir', async () => {
    setup()
    await open()
    expect(dialog()!.textContent).toContain('Market')
    expect(dialog()!.textContent).not.toContain('Maaş')
  })

  it('kaydeder, kapanır, bildirim gösterir ve sonraki açılışta boş gelir', async () => {
    const { spy } = setup()
    spy.mockResolvedValue({} as never)
    await open()
    await type('#quick-amount', '650')
    await type('#quick-name', 'Migros')
    await clickText('Market')
    await clickText('Kaydet')
    expect(spy.mock.calls[0]![0]).toEqual({
      amount: 65000,
      name: 'Migros',
      categoryId: 'c1',
      date: '2026-12-01',
    })
    expect(dialog()).toBeNull()
    expect(useUiStore().toasts.at(-1)).toMatchObject({
      message: 'Harcama eklendi',
      kind: 'info',
    })
    await open()
    expect(q<HTMLInputElement>('#quick-amount')!.value).toBe('')
    expect(q<HTMLInputElement>('#quick-name')!.value).toBe('')
  })

  it('tutar boşsa hata gösterir ve kaydetmez', async () => {
    const { spy } = setup()
    await open()
    await clickText('Kaydet')
    expect(dialog()!.textContent).toContain('Tutarı gir.')
    expect(spy).not.toHaveBeenCalled()
  })

  it('kayıt hatasında bildirim gösterir ve kapanır', async () => {
    const { spy } = setup()
    spy.mockRejectedValue(new Error('Harcama eklendi ama ödendi işaretlenemedi'))
    await open()
    await type('#quick-amount', '650')
    await clickText('Kaydet')
    expect(useUiStore().toasts.at(-1)?.message).toBe('Harcama eklendi ama ödendi işaretlenemedi')
    expect(dialog()).toBeNull()
  })

  it('kaydederken Kaydet devre dışı', async () => {
    const { spy } = setup()
    spy.mockReturnValue(new Promise(() => {}))
    await open()
    await type('#quick-amount', '650')
    await clickText('Kaydet')
    const btn = [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Kaydet'),
    )!
    expect(btn.disabled).toBe(true)
  })
})

describe('App içinde', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  it('yalnızca ana sekmelerde görünür', async () => {
    const { default: App } = await import('@/App.vue')
    const Stub = { template: '<div />' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'dashboard', component: Stub },
        { path: '/borclar/yeni', name: 'debt-new', component: Stub },
      ],
    })
    await router.push('/')
    await router.isReady()
    const header = document.createElement('div')
    header.id = 'header-actions'
    document.body.appendChild(header)
    wrapper = mount(App, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    expect(document.querySelector('button[aria-label="Harcama ekle"]')).not.toBeNull()
    // Düğme son satırı kapatmasın: alt boşluk düğmenin üst kenarını aşar.
    expect(document.querySelector('main')!.className).toContain('pb-fab')
    await router.push('/borclar/yeni')
    await flushPromises()
    expect(document.querySelector('button[aria-label="Harcama ekle"]')).toBeNull()
    expect(document.querySelector('main')!.className).toContain('pb-28')
  })
})
