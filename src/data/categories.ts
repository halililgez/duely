import { supabase } from './supabase'
import { DataError } from './errors'
import type { Category, CategoryKind } from '@/domain/cashflow'

interface CategoryRow {
  id: string
  name: string
  color: string
  kind: CategoryKind
  sort_order: number
}

const map = (r: CategoryRow): Category => ({
  id: r.id,
  name: r.name,
  color: r.color,
  kind: r.kind,
  sortOrder: r.sort_order,
})

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, color, kind, sort_order')
    .order('sort_order')
    .order('name')
  if (error) throw new DataError('Kategoriler yüklenemedi', error)
  return (data as CategoryRow[]).map(map)
}

export type CategoryDraft = Omit<Category, 'id'> & { id?: string }

function toRow(c: CategoryDraft) {
  return { name: c.name.trim(), color: c.color, kind: c.kind, sort_order: c.sortOrder }
}

export async function saveCategory(draft: CategoryDraft): Promise<Category> {
  const query = draft.id
    ? supabase.from('categories').update(toRow(draft)).eq('id', draft.id)
    : supabase.from('categories').insert(toRow(draft))
  const { data, error } = await query.select('id, name, color, kind, sort_order').single()
  if (error) {
    if (error.code === '23505') throw new DataError('Bu adda bir kategori zaten var')
    throw new DataError('Kategori kaydedilemedi', error)
  }
  return map(data as CategoryRow)
}

export async function insertCategories(drafts: CategoryDraft[]): Promise<void> {
  const { error } = await supabase.from('categories').insert(drafts.map(toRow))
  if (error) throw new DataError('Kategoriler eklenemedi', error)
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await supabase.from('categories').delete().eq('id', id)
  if (error) throw new DataError('Kategori silinemedi', error)
}
