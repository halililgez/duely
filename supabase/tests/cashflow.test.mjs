// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest'
import { fileURLToPath } from 'node:url'
import { createDb, U1, U2 } from './harness.mjs'

const migrations = fileURLToPath(new URL('../migrations', import.meta.url))

describe('cashflow migration', () => {
  let t
  let categoryId
  let itemId

  beforeAll(async () => {
    t = await createDb(migrations)
    categoryId = (
      await t.as(
        U1,
        `insert into public.categories (name, color, kind) values ('Faturalar', '#f59e0b', 'expense') returning id`,
      )
    ).rows[0].id
    itemId = (
      await t.as(
        U1,
        `insert into public.cashflow_items (kind, name, amount, category_id, frequency, day_of_month, start_date)
         values ('expense', 'Elektrik', 850.40, $1, 'monthly', 20, '2026-01-20') returning id`,
        [categoryId],
      )
    ).rows[0].id
  })

  it('tekrar kaydı upsert edilebilir (item_id + original_date tekil)', async () => {
    const upsert = `insert into public.cashflow_occurrences (item_id, original_date, completed_at, amount)
      values ($1, '2026-12-20', $2, $3)
      on conflict (item_id, original_date) do update
        set completed_at = excluded.completed_at, amount = excluded.amount`
    await t.as(U1, upsert, [itemId, '2026-12-20', '900.10'])
    await t.as(U1, upsert, [itemId, null, '910.00'])
    const r = await t.as(
      U1,
      'select count(*)::int c, max(amount)::text a, bool_or(completed_at is not null) done from public.cashflow_occurrences',
    )
    expect(r.rows[0]).toEqual({ c: 1, a: '910.00', done: false })
  })

  it('atlanmış tekrar aynı anda gerçekleşmiş olamaz', async () => {
    const err = await t.errorOf(
      t.as(
        U1,
        `insert into public.cashflow_occurrences (item_id, original_date, completed_at, is_skipped) values ($1, '2027-01-20', '2027-01-20', true)`,
        [itemId],
      ),
    )
    expect(err).toMatch(/check constraint/)
  })

  it('geçersiz renk ve bitişin başlangıçtan önce olması reddedilir', async () => {
    expect(
      await t.errorOf(t.as(U1, `insert into public.categories (name, color) values ('X', 'red')`)),
    ).toMatch(/check constraint/)
    expect(
      await t.errorOf(
        t.as(
          U1,
          `insert into public.cashflow_items (kind, name, amount, frequency, start_date, end_date)
           values ('income', 'Y', 1, 'monthly', '2026-05-01', '2026-04-01')`,
        ),
      ),
    ).toMatch(/check constraint/)
  })

  it('başka kullanıcı görmez, kendi kalemine başkasının kategorisini bağlayamaz', async () => {
    expect((await t.as(U2, 'select count(*)::int c from public.cashflow_items')).rows[0].c).toBe(0)
    expect((await t.as(U2, 'select count(*)::int c from public.categories')).rows[0].c).toBe(0)
    expect(
      (await t.as(null, 'select count(*)::int c from public.cashflow_occurrences')).rows[0].c,
    ).toBe(0)
    const err = await t.errorOf(
      t.as(
        U2,
        `insert into public.cashflow_items (kind, name, amount, category_id, frequency, start_date)
         values ('expense', 'Z', 1, $1, 'once', '2026-12-01')`,
        [categoryId],
      ),
    )
    expect(err).toMatch(/foreign key/)
  })

  it('kategori silinince kalem kalır, kategorisiz olur', async () => {
    await t.as(U1, 'delete from public.categories where id = $1', [categoryId])
    const r = await t.as(
      U1,
      'select category_id, user_id::text from public.cashflow_items where id = $1',
      [itemId],
    )
    expect(r.rows[0]).toEqual({ category_id: null, user_id: U1 })
  })

  it('kalem silinince tekrar kayıtları silinir', async () => {
    await t.as(U1, 'delete from public.cashflow_items where id = $1', [itemId])
    expect(
      (await t.as(U1, 'select count(*)::int c from public.cashflow_occurrences')).rows[0].c,
    ).toBe(0)
  })
})
