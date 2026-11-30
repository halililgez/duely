// @vitest-environment node
import { describe, expect, it, beforeAll } from 'vitest'
import { fileURLToPath } from 'node:url'
import { createDb, U1, U2 } from './harness.mjs'

const migrations = fileURLToPath(new URL('../migrations', import.meta.url))

const debt = {
  name: 'Konut',
  type: 'bank_loan',
  installment_count: 3,
  installment_amount: '1500.50',
  first_due_date: '2027-01-15',
  payment_day: 15,
  shift_weekend: false,
  principal: null,
}
const plan = [1, 2, 3].map((s) => ({
  seq: s,
  due_date: `2027-0${s}-15`,
  amount: '1500.50',
  paid_at: s === 1 ? '2027-01-15' : null,
  paid_amount: s === 1 ? '1500.50' : null,
}))

describe('debts migration', () => {
  let t
  let id

  beforeAll(async () => {
    t = await createDb(migrations)
    const r = await t.as(U1, 'select public.save_debt($1, $2) as id', [debt, JSON.stringify(plan)])
    id = r.rows[0].id
  })

  it('borç ve taksitleri numeric olarak kaydeder', async () => {
    const r = await t.as(
      U1,
      'select count(*)::int c, sum(amount)::text s from public.debt_installments',
    )
    expect(r.rows[0]).toEqual({ c: 3, s: '4501.50' })
  })

  it('başka kullanıcı ve anon hiçbir şey göremez/değiştiremez', async () => {
    expect((await t.as(U2, 'select count(*)::int c from public.debts')).rows[0].c).toBe(0)
    expect((await t.as(U2, 'select count(*)::int c from public.debt_installments')).rows[0].c).toBe(
      0,
    )
    expect((await t.as(null, 'select count(*)::int c from public.debts')).rows[0].c).toBe(0)
    const upd = await t.as(U2, 'update public.debts set name = $2 where id = $1', [id, 'x'])
    expect(upd.affectedRows).toBe(0)
    expect(await t.errorOf(t.as(U2, 'select public.save_debt($1)', [{ ...debt, id }]))).toMatch(
      /bulunamadı/,
    )
  })

  it('başkasının borcuna taksit eklenemez', async () => {
    const err = await t.errorOf(
      t.as(
        U2,
        `insert into public.debt_installments (debt_id, seq, due_date, amount) values ($1, 9, '2027-01-01', 1)`,
        [id],
      ),
    )
    expect(err).toMatch(/foreign key/)
  })

  it('anon save_debt fonksiyonunu çağıramaz', async () => {
    const err = await t.errorOf(t.as(null, 'select public.save_debt($1, $2)', [debt, '[]']))
    expect(err).toMatch(/permission denied/)
  })

  it('plan verilmezse yalnızca borç bilgisi güncellenir, taksitler korunur', async () => {
    await t.as(U1, 'select public.save_debt($1)', [{ ...debt, id, name: 'Konut Kredisi' }])
    const r = await t.as(
      U1,
      'select d.name, count(i.*)::int c from public.debts d join public.debt_installments i on i.debt_id = d.id group by d.name',
    )
    expect(r.rows[0]).toEqual({ name: 'Konut Kredisi', c: 3 })
  })

  it('plan verilirse taksitler tamamen değiştirilir', async () => {
    await t.as(U1, 'select public.save_debt($1, $2)', [
      { ...debt, id, installment_count: 2 },
      JSON.stringify(plan.slice(0, 2)),
    ])
    const r = await t.as(U1, 'select count(*)::int c from public.debt_installments')
    expect(r.rows[0].c).toBe(2)
  })

  it('hatalı plan tüm işlemi geri alır', async () => {
    const err = await t.errorOf(
      t.as(U1, 'select public.save_debt($1, $2)', [
        { ...debt, id, name: 'DEĞİŞMEMELİ' },
        JSON.stringify([{ seq: 1, due_date: '2027-01-01', amount: '-5' }]),
      ]),
    )
    expect(err).toMatch(/amount_check/)
    const r = await t.as(
      U1,
      'select name, (select count(*)::int from public.debt_installments) c from public.debts',
    )
    expect(r.rows[0]).toEqual({ name: 'Konut', c: 2 })
  })

  it('ödendi bilgisi tutarlı olmalı (tarih ve tutar birlikte)', async () => {
    const err = await t.errorOf(
      t.as(U1, `update public.debt_installments set paid_at = '2027-01-01' where seq = 2`),
    )
    expect(err).toMatch(/check constraint/)
  })

  it('borç silinince taksitleri de silinir', async () => {
    await t.as(U1, 'delete from public.debts where id = $1', [id])
    const r = await t.as(U1, 'select count(*)::int c from public.debt_installments')
    expect(r.rows[0].c).toBe(0)
  })
})
