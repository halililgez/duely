import type { CashflowItem, Category } from './cashflow'
import type { IsoDate } from './dates'
import { DEBT_TYPE_LABELS, summarizeDebt, type Debt } from './debt'

const FOLD: Record<string, string> = { ı: 'i', ş: 's', ç: 'c', ğ: 'g', ö: 'o', ü: 'u' }

/** Arama için: Türkçe küçük harf, Türkçe karakterler ASCII karşılığına, boşluklar sadeleşir. */
export function foldTR(s: string): string {
  return (
    s
      .toLocaleLowerCase('tr')
      .replace(/[ışçğöü]/g, (c) => FOLD[c]!)
      // Şapkalı harfler (â, î, û) ve ayrık birleşik işaretler (i + U+0307) atılır.
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .trim()
      .replace(/\s+/g, ' ')
  )
}

export interface DebtHit {
  debt: Debt
  /** Arşivli ya da tüm taksitleri ödenmiş */
  closed: boolean
}

export interface ItemHit {
  item: CashflowItem
  categoryName: string | null
}

export interface SearchResults {
  debts: DebtHit[]
  items: ItemHit[]
}

function matches(words: string[], fields: (string | null)[]): boolean {
  const haystack = foldTR(fields.filter(Boolean).join(' '))
  return words.every((w) => haystack.includes(w))
}

function compare(q: string, a: { inactive: boolean; name: string }, b: typeof a): number {
  if (a.inactive !== b.inactive) return a.inactive ? 1 : -1
  const sa = foldTR(a.name).startsWith(q)
  const sb = foldTR(b.name).startsWith(q)
  if (sa !== sb) return sa ? -1 : 1
  return a.name.localeCompare(b.name, 'tr')
}

/** Borçlarda ad, kime/nereye, not ve tür; kalemlerde ad, kategori ve not. Her kelime bir alanda geçmeli. */
export function searchRecords(
  query: string,
  debts: readonly Debt[],
  items: readonly CashflowItem[],
  categories: readonly Category[],
  today: IsoDate,
): SearchResults {
  const q = foldTR(query)
  if (q === '') return { debts: [], items: [] }
  const words = q.split(' ')
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]))

  const debtHits = debts
    .filter((d) => matches(words, [d.name, d.creditor, d.notes, DEBT_TYPE_LABELS[d.type]]))
    .map((debt) => ({
      debt,
      closed: debt.isArchived || summarizeDebt(debt.installments, today).isClosed,
    }))
    .sort((a, b) =>
      compare(
        q,
        { inactive: a.closed, name: a.debt.name },
        { inactive: b.closed, name: b.debt.name },
      ),
    )

  const itemHits = items
    .map((item) => ({
      item,
      categoryName: (item.categoryId && categoryNames.get(item.categoryId)) || null,
    }))
    .filter((h) => matches(words, [h.item.name, h.categoryName, h.item.notes]))
    .sort((a, b) =>
      compare(
        q,
        { inactive: !a.item.isActive, name: a.item.name },
        { inactive: !b.item.isActive, name: b.item.name },
      ),
    )

  return { debts: debtHits, items: itemHits }
}
