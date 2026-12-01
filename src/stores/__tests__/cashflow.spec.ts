import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  saveCashflowItem: vi.fn(),
  upsertOccurrence: vi.fn(),
  deleteOccurrence: vi.fn(),
  fetchCashflow: vi.fn(),
}))
vi.mock('@/data/cashflow', () => api)

const { useCashflowStore } = await import('../cashflow')

const input = { amount: 65000, name: 'Migros', categoryId: null, date: '2026-12-01' }

describe('addQuickExpense', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T09:00:00Z'))
    api.saveCashflowItem.mockImplementation(async (draft) => ({ ...draft, id: 'i1' }))
    api.upsertOccurrence.mockImplementation(async (itemId, originalDate, patch) => ({
      id: 'r1',
      itemId,
      originalDate,
      ...patch,
    }))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
  })

  it('kalemi kaydeder ve o tarihte ödendi işaretler', async () => {
    const store = useCashflowStore()
    const item = await store.addQuickExpense(input, [])
    expect(item.id).toBe('i1')
    expect(store.items).toHaveLength(1)
    expect(store.records[0]).toMatchObject({
      itemId: 'i1',
      originalDate: '2026-12-01',
      completedAt: '2026-12-01',
    })
  })

  it('işaretleme başarısızsa kalem kalır ve anlaşılır hata fırlatır', async () => {
    api.upsertOccurrence.mockRejectedValue(new Error('ağ'))
    const store = useCashflowStore()
    await expect(store.addQuickExpense(input, [])).rejects.toThrow(
      'Harcama eklendi ama ödendi işaretlenemedi',
    )
    expect(store.items).toHaveLength(1)
    expect(store.records).toHaveLength(0)
  })

  it('geçersiz girişte hiçbir şey yazmaz', async () => {
    const store = useCashflowStore()
    await expect(store.addQuickExpense({ ...input, amount: null }, [])).rejects.toThrow(
      'Tutarı gir.',
    )
    expect(api.saveCashflowItem).not.toHaveBeenCalled()
  })
})

describe('yarış ve tarih düzeltme', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T09:00:00Z'))
    api.saveCashflowItem.mockImplementation(async (draft) => ({ ...draft, id: draft.id ?? 'i1' }))
    api.upsertOccurrence.mockImplementation(async (itemId, originalDate, patch) => ({
      id: `r-${originalDate}`,
      itemId,
      originalDate,
      ...patch,
    }))
    api.deleteOccurrence.mockResolvedValue(undefined)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
  })

  it('yükleme sürerken eklenen harcama yükleme bitince kaybolmaz', async () => {
    let resolveFetch!: (v: { items: never[]; records: never[] }) => void
    api.fetchCashflow.mockReturnValue(new Promise((r) => (resolveFetch = r)))
    const store = useCashflowStore()
    const loading = store.load()
    const adding = store.addQuickExpense(input, [])
    resolveFetch({ items: [], records: [] })
    await Promise.all([loading, adding])
    expect(store.items.map((i) => i.id)).toEqual(['i1'])
    expect(store.records).toHaveLength(1)
  })

  it('tek seferlik kalemin tarihi değişince ödendi kaydı yeni tarihe taşınır', async () => {
    const store = useCashflowStore()
    await store.addQuickExpense(input, [])
    const item = store.items[0]!
    await store.saveItem({ ...item, rule: { ...item.rule, startDate: '2026-11-28' } })
    expect(api.upsertOccurrence).toHaveBeenLastCalledWith('i1', '2026-11-28', {
      amount: null,
      dueDate: null,
      completedAt: '2026-11-28',
      isSkipped: false,
    })
    expect(api.deleteOccurrence).toHaveBeenCalledWith('r-2026-12-01')
    expect(store.records.map((r) => [r.originalDate, r.completedAt])).toEqual([
      ['2026-11-28', '2026-11-28'],
    ])
  })
})
