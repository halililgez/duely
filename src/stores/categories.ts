import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as api from '@/data/categories'
import type { CategoryDraft } from '@/data/categories'
import type { CashflowKind, Category } from '@/domain/cashflow'

export const CATEGORY_COLORS = [
  '#10b981',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#84cc16',
  '#64748b',
]

export const SUGGESTED_CATEGORIES: Omit<CategoryDraft, 'sortOrder'>[] = [
  { name: 'Maaş', color: '#10b981', kind: 'income' },
  { name: 'Ek gelir', color: '#22c55e', kind: 'income' },
  { name: 'Kira', color: '#6366f1', kind: 'expense' },
  { name: 'Faturalar', color: '#f59e0b', kind: 'expense' },
  { name: 'Abonelikler', color: '#8b5cf6', kind: 'expense' },
  { name: 'Market', color: '#06b6d4', kind: 'expense' },
  { name: 'Ulaşım', color: '#3b82f6', kind: 'expense' },
  { name: 'Sağlık', color: '#ef4444', kind: 'expense' },
  { name: 'Eğitim', color: '#ec4899', kind: 'expense' },
  { name: 'Kredi kartı', color: '#f97316', kind: 'expense' },
  { name: 'Diğer', color: '#64748b', kind: 'both' },
]

export const useCategoriesStore = defineStore('categories', () => {
  const categories = ref<Category[]>([])
  const loaded = ref(false)
  let inflight: Promise<void> | null = null

  function load(force = false): Promise<void> {
    if (loaded.value && !force) return Promise.resolve()
    inflight ??= (async () => {
      try {
        categories.value = await api.fetchCategories()
        loaded.value = true
      } finally {
        inflight = null
      }
    })()
    return inflight
  }

  const byId = computed(() => new Map(categories.value.map((c) => [c.id, c])))

  function forKind(kind: CashflowKind) {
    return categories.value.filter((c) => c.kind === kind || c.kind === 'both')
  }

  async function save(draft: CategoryDraft) {
    const saved = await api.saveCategory(draft)
    const index = categories.value.findIndex((c) => c.id === saved.id)
    if (index >= 0) categories.value[index] = saved
    else categories.value.push(saved)
    return saved
  }

  async function remove(id: string) {
    await api.deleteCategory(id)
    categories.value = categories.value.filter((c) => c.id !== id)
  }

  async function addSuggested() {
    const existing = new Set(categories.value.map((c) => c.name.toLocaleLowerCase('tr')))
    const missing = SUGGESTED_CATEGORIES.filter(
      (c) => !existing.has(c.name.toLocaleLowerCase('tr')),
    )
    if (missing.length === 0) return
    await api.insertCategories(
      missing.map((c, i) => ({ ...c, sortOrder: categories.value.length + i })),
    )
    await load(true)
  }

  return { categories, loaded, load, byId, forKind, save, remove, addSuggested }
})
