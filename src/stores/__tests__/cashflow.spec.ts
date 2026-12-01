import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  saveCashflowItem: vi.fn(),
  upsertOccurrence: vi.fn(),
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
