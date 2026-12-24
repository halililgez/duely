// @vitest-environment node
import { describe, expect, it, beforeAll } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createDb, U1 } from './harness.mjs'
import { parseBackup } from '../../src/data/backup'

const migrations = fileURLToPath(new URL('../migrations', import.meta.url))
const query = () =>
  readFileSync(
    fileURLToPath(new URL('../../scripts/supabase-disa-aktar.sql', import.meta.url)),
    'utf8',
  )

describe('Supabase dışa aktarma sorgusu', () => {
  let t
  beforeAll(async () => {
    t = await createDb(migrations)
  })

  // SQL Editor postgres rolüyle çalışır (RLS uygulanmaz).
  const run = async () => {
    const r = await t.db.query(query())
    expect(r.rows).toHaveLength(1)
    expect(Object.keys(r.rows[0])).toEqual(['yedek'])
    const { yedek } = r.rows[0]
    return typeof yedek === 'string' ? JSON.parse(yedek) : yedek
  }

  it('boş tablolar boş dizi döner', async () => {
    const b = await run()
    expect(b).toMatchObject({
      app: 'duely',
      version: 1,
      categories: [],
      debts: [],
      installments: [],
      items: [],
      occurrences: [],
    })
    expect(() => parseBackup(JSON.stringify(b))).not.toThrow()
  })

  it('kayıtları yedek biçiminde döndürür', async () => {
    await t.db.exec(`set request.jwt.claim.sub = '${U1}'`)
    await t.db.exec(`
      insert into public.categories (id, name, color, kind, sort_order)
        values ('aaaaaaaa-0000-0000-0000-000000000001', 'Kira', '#6366f1', 'expense', 2);
      insert into public.debts (id, name, type, principal, installment_count, installment_amount,
          first_due_date, payment_day)
        values ('aaaaaaaa-0000-0000-0000-000000000002', 'Konut', 'bank_loan', 2469.12, 2, 1234.56,
          '2027-01-15', 15);
      insert into public.debt_installments (debt_id, seq, due_date, amount, paid_at, paid_amount)
        values ('aaaaaaaa-0000-0000-0000-000000000002', 1, '2027-01-15', 1234.56, '2027-01-14', 1234.56),
               ('aaaaaaaa-0000-0000-0000-000000000002', 2, '2027-02-15', 1234.56, null, null);
      insert into public.cashflow_items (id, kind, name, amount, frequency, day_of_month, start_date)
        values ('aaaaaaaa-0000-0000-0000-000000000003', 'expense', 'Aidat', 750, 'monthly', 5,
          '2026-12-05');
      insert into public.cashflow_occurrences (item_id, original_date, completed_at)
        values ('aaaaaaaa-0000-0000-0000-000000000003', '2026-12-05', '2026-12-05');
    `)
    const b = await run()
    expect(b.categories[0]).toEqual({
      id: 'aaaaaaaa-0000-0000-0000-000000000001',
      name: 'Kira',
      color: '#6366f1',
      kind: 'expense',
      sortOrder: 2,
    })
    expect(b.debts[0]).toMatchObject({
      type: 'bank_loan',
      principal: 246912,
      installmentAmount: 123456,
      installmentCount: 2,
      firstDueDate: '2027-01-15',
      paymentDay: 15,
      shiftWeekend: false,
      isArchived: false,
      creditor: null,
      notes: null,
    })
    expect(b.installments.map((i) => [i.seq, i.amount, i.paidAt, i.paidAmount])).toEqual([
      [1, 123456, '2027-01-14', 123456],
      [2, 123456, null, null],
    ])
    expect(b.items[0]).toMatchObject({
      amount: 75000,
      categoryId: null,
      isActive: true,
      rule: {
        frequency: 'monthly',
        interval: 1,
        startDate: '2026-12-05',
        endDate: null,
        dayOfMonth: 5,
        dayOfWeek: null,
        monthOfYear: null,
      },
    })
    expect(b.occurrences[0]).toMatchObject({
      originalDate: '2026-12-05',
      amount: null,
      dueDate: null,
      completedAt: '2026-12-05',
      isSkipped: false,
    })
    expect(JSON.stringify(b)).not.toContain(U1)
    expect(parseBackup(JSON.stringify(b))).toEqual(b)
  })
})
