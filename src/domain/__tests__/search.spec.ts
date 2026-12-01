import { describe, expect, it } from 'vitest'
import { foldTR, searchRecords } from '../search'
import type { Debt } from '../debt'
import type { CashflowItem, Category } from '../cashflow'

const today = '2026-12-01'

function debt(id: string, patch: Partial<Debt> = {}): Debt {
  return {
    id,
    name: id,
    type: 'bank_loan',
    creditor: null,
    principal: null,
    installmentCount: 1,
    installmentAmount: 1000,
    firstDueDate: '2027-01-10',
    paymentDay: 10,
    shiftWeekend: false,
    notes: null,
    isArchived: false,
    createdAt: '2026-01-01',
    installments: [{ seq: 1, dueDate: '2027-01-10', amount: 1000, paidAt: null, paidAmount: null }],
    ...patch,
  }
}

function item(id: string, patch: Partial<CashflowItem> = {}): CashflowItem {
  return {
    id,
    kind: 'expense',
    name: id,
    amount: 1000,
    categoryId: null,
    rule: { frequency: 'monthly', interval: 1, startDate: '2026-01-01', endDate: null },
    isActive: true,
    notes: null,
    ...patch,
  }
}

const food: Category = { id: 'c1', name: 'Gıda', color: '#22c55e', kind: 'expense', sortOrder: 0 }

describe('foldTR', () => {
  it('Türkçe küçük harfe çevirir, karakterleri katlar, boşlukları sadeleştirir', () => {
    expect(foldTR('  İzmir  IŞIK Ödeme ')).toBe('izmir isik odeme')
    expect(foldTR('ÇĞÜ')).toBe('cgu')
  })

  it('şapkalı harfleri ve ayrık noktayı katlar', () => {
    expect(foldTR('Kâr Hâlâ Âşık')).toBe('kar hala asik')
    expect(foldTR('i̇zmir')).toBe('izmir')
  })
})

describe('searchRecords', () => {
  it('boş sorgu sonuç vermez', () => {
    expect(searchRecords('   ', [debt('a')], [item('b')], [], today)).toEqual({
      debts: [],
      items: [],
    })
  })

  it('ad ve tür etiketinde arar; adı sorguyla başlayan önce gelir', () => {
    const debts = [
      debt('Konut kredisi'),
      debt('Kart ekstresi', { type: 'credit_card' }),
      debt('Telefon', { type: 'installment_purchase' }),
    ]
    const r = searchRecords('kredi', debts, [], [], today)
    expect(r.debts.map((h) => h.debt.name)).toEqual(['Kart ekstresi', 'Konut kredisi'])
    const r2 = searchRecords('Konut', debts, [], [], today)
    expect(r2.debts.map((h) => h.debt.name)).toEqual(['Konut kredisi'])
  })

  it('kime/nereye ve notta arar', () => {
    const r = searchRecords('ziraat', [debt('a', { creditor: 'Ziraat' }), debt('b')], [], [], today)
    expect(r.debts.map((h) => h.debt.id)).toEqual(['a'])
  })

  it('Türkçe karakter farkı gözetmez; not alanında arar', () => {
    const r = searchRecords('odeme', [], [item('Kira', { notes: 'Kira ödemesi' })], [], today)
    expect(r.items.map((h) => h.item.name)).toEqual(['Kira'])
  })

  it('her kelime bir alanda geçmeli; kategori adı aranır', () => {
    const items = [
      item('Market', { categoryId: 'c1' }),
      item('Market yedek'),
      item('Fırın', { categoryId: 'c1' }),
    ]
    const r = searchRecords('market gida', [], items, [food], today)
    expect(r.items).toEqual([{ item: items[0], categoryName: 'Gıda' }])
  })

  it('arşivli ve kapanmış borçlar kapalı olarak sonda', () => {
    const paid = debt('Kredi A', {
      installments: [
        { seq: 1, dueDate: '2026-10-10', amount: 1000, paidAt: '2026-10-10', paidAmount: 1000 },
      ],
    })
    const archived = debt('Kredi B', { isArchived: true })
    const open = debt('Kredi C')
    const r = searchRecords('kredi', [paid, archived, open], [], [], today)
    expect(r.debts.map((h) => [h.debt.name, h.closed])).toEqual([
      ['Kredi C', false],
      ['Kredi A', true],
      ['Kredi B', true],
    ])
  })

  it('pasif kalemler sonda; olmayan kategori çökmez', () => {
    const items = [item('Su', { isActive: false }), item('Sigorta', { categoryId: 'yok' })]
    const r = searchRecords('s', [], items, [food], today)
    expect(r.items).toEqual([
      { item: items[1], categoryName: null },
      { item: items[0], categoryName: null },
    ])
  })
})
