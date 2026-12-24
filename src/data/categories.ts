import { db, newId } from './db'
import { DataError } from './errors'
import { assertRow } from './schema'
import type { Category } from '@/domain/cashflow'

export async function fetchCategories(): Promise<Category[]> {
  try {
    const all = await db.categories.toArray()
    return all.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'tr'))
  } catch (e) {
    throw new DataError('Kategoriler yüklenemedi', e)
  }
}

export type CategoryDraft = Omit<Category, 'id'> & { id?: string }

function toRecord(c: CategoryDraft, id: string): Category {
  const record = { id, name: c.name.trim(), color: c.color, kind: c.kind, sortOrder: c.sortOrder }
  assertRow('categories', record)
  return record
}

const isDuplicate = (e: unknown) => e instanceof Error && e.name === 'ConstraintError'

export async function saveCategory(draft: CategoryDraft): Promise<Category> {
  const record = toRecord(draft, draft.id ?? newId())
  try {
    await db.transaction('rw', db.categories, async () => {
      if (!draft.id) await db.categories.add(record)
      else if (await db.categories.get(draft.id)) await db.categories.put(record)
      else throw new DataError('Kategori bulunamadı')
    })
  } catch (e) {
    if (isDuplicate(e)) throw new DataError('Bu adda bir kategori zaten var')
    throw new DataError('Kategori kaydedilemedi', e)
  }
  return record
}

export async function insertCategories(drafts: CategoryDraft[]): Promise<void> {
  try {
    await db.transaction('rw', db.categories, () =>
      db.categories.bulkAdd(drafts.map((d) => toRecord(d, newId()))),
    )
  } catch (e) {
    throw new DataError('Kategoriler eklenemedi', e)
  }
}

export async function deleteCategory(id: string): Promise<void> {
  try {
    await db.transaction('rw', db.categories, db.items, async () => {
      await db.items.where('categoryId').equals(id).modify({ categoryId: null })
      await db.categories.delete(id)
    })
  } catch (e) {
    throw new DataError('Kategori silinemedi', e)
  }
}
