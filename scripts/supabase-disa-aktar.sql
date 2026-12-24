-- Supabase'deki tüm veriyi Duely yedek dosyası biçiminde döndürür (salt okunur).
-- SQL Editor'da çalıştır; tek satırlık "yedek" hücresinin tamamını kopyalayıp .json dosyasına kaydet.
select jsonb_build_object(
  'app', 'duely',
  'version', 1,
  'exportedAt', now(),

  'categories', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id,
      'name', c.name,
      'color', c.color,
      'kind', c.kind,
      'sortOrder', c.sort_order
    ) order by c.created_at), '[]'::jsonb)
    from public.categories c
  ),

  'debts', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', d.id,
      'name', d.name,
      'type', d.type,
      'creditor', nullif(d.creditor, ''),
      'principal', (d.principal * 100)::bigint,
      'installmentCount', d.installment_count,
      'installmentAmount', (d.installment_amount * 100)::bigint,
      'firstDueDate', d.first_due_date,
      'paymentDay', d.payment_day,
      'shiftWeekend', d.shift_weekend,
      'notes', nullif(d.notes, ''),
      'isArchived', d.is_archived,
      'createdAt', d.created_at
    ) order by d.created_at), '[]'::jsonb)
    from public.debts d
  ),

  'installments', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', i.id,
      'debtId', i.debt_id,
      'seq', i.seq,
      'dueDate', i.due_date,
      'amount', (i.amount * 100)::bigint,
      'paidAt', i.paid_at,
      'paidAmount', (i.paid_amount * 100)::bigint
    ) order by i.debt_id, i.seq), '[]'::jsonb)
    from public.debt_installments i
  ),

  'items', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', k.id,
      'kind', k.kind,
      'name', k.name,
      'amount', (k.amount * 100)::bigint,
      'categoryId', k.category_id,
      'rule', jsonb_build_object(
        'frequency', k.frequency,
        'interval', k.interval,
        'startDate', k.start_date,
        'endDate', k.end_date,
        'dayOfMonth', k.day_of_month,
        'dayOfWeek', k.day_of_week,
        'monthOfYear', k.month_of_year
      ),
      'isActive', k.is_active,
      'notes', nullif(k.notes, ''),
      'createdAt', k.created_at
    ) order by k.created_at), '[]'::jsonb)
    from public.cashflow_items k
  ),

  'occurrences', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id,
      'itemId', o.item_id,
      'originalDate', o.original_date,
      'amount', (o.amount * 100)::bigint,
      'dueDate', o.due_date,
      'completedAt', o.completed_at,
      'isSkipped', o.is_skipped
    ) order by o.created_at), '[]'::jsonb)
    from public.cashflow_occurrences o
  )
) as yedek;
