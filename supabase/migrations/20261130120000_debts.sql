-- Faz 1: Borçlar ve taksitler

create type public.debt_type as enum ('bank_loan', 'installment_purchase', 'personal', 'other');

create table public.debts (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name               text not null check (char_length(name) between 1 and 100),
  type               public.debt_type not null,
  creditor           text check (char_length(creditor) <= 100),
  principal          numeric(14, 2) check (principal > 0),
  installment_count  integer not null check (installment_count between 1 and 600),
  installment_amount numeric(14, 2) not null check (installment_amount > 0),
  first_due_date     date not null,
  payment_day        smallint not null check (payment_day between 1 and 31),
  shift_weekend      boolean not null default false,
  notes              text check (char_length(notes) <= 1000),
  is_archived        boolean not null default false,
  created_at         timestamptz not null default now(),
  -- taksitlerin aynı kullanıcıya ait borca bağlanmasını garanti etmek için
  unique (id, user_id)
);

create table public.debt_installments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  debt_id     uuid not null,
  seq         integer not null check (seq >= 1),
  due_date    date not null,
  amount      numeric(14, 2) not null check (amount > 0),
  paid_at     date,
  paid_amount numeric(14, 2) check (paid_amount > 0),
  created_at  timestamptz not null default now(),
  foreign key (debt_id, user_id) references public.debts (id, user_id) on delete cascade,
  unique (debt_id, seq),
  check ((paid_at is null) = (paid_amount is null))
);

create index debts_user_idx on public.debts (user_id);
create index debt_installments_user_due_idx on public.debt_installments (user_id, due_date);

-- Row Level Security: herkes yalnızca kendi satırlarını görür/değiştirir.
alter table public.debts enable row level security;
alter table public.debt_installments enable row level security;

create policy debts_owner on public.debts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy debt_installments_owner on public.debt_installments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

/*
  Borcu ve taksit planını tek transaction'da kaydeder.
  - p_debt.id yoksa yeni borç oluşturur.
  - p_installments null ise (yalnızca ad/not gibi alanlar değiştiyse) mevcut plan korunur;
    değilse plan tamamen bu listeyle değiştirilir (ödeme bilgileri istemcide taşınır).
  security invoker: RLS aynen uygulanır.
*/
create function public.save_debt(p_debt jsonb, p_installments jsonb default null)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := nullif(p_debt ->> 'id', '')::uuid;
begin
  if v_id is null then
    if p_installments is null or jsonb_array_length(p_installments) = 0 then
      raise exception 'Yeni borç için taksit planı gerekli';
    end if;

    insert into public.debts (
      name, type, creditor, principal, installment_count, installment_amount,
      first_due_date, payment_day, shift_weekend, notes
    ) values (
      p_debt ->> 'name',
      (p_debt ->> 'type')::public.debt_type,
      nullif(p_debt ->> 'creditor', ''),
      (p_debt ->> 'principal')::numeric,
      (p_debt ->> 'installment_count')::integer,
      (p_debt ->> 'installment_amount')::numeric,
      (p_debt ->> 'first_due_date')::date,
      (p_debt ->> 'payment_day')::smallint,
      coalesce((p_debt ->> 'shift_weekend')::boolean, false),
      nullif(p_debt ->> 'notes', '')
    )
    returning id into v_id;
  else
    update public.debts set
      name               = p_debt ->> 'name',
      type               = (p_debt ->> 'type')::public.debt_type,
      creditor           = nullif(p_debt ->> 'creditor', ''),
      principal          = (p_debt ->> 'principal')::numeric,
      installment_count  = (p_debt ->> 'installment_count')::integer,
      installment_amount = (p_debt ->> 'installment_amount')::numeric,
      first_due_date     = (p_debt ->> 'first_due_date')::date,
      payment_day        = (p_debt ->> 'payment_day')::smallint,
      shift_weekend      = coalesce((p_debt ->> 'shift_weekend')::boolean, false),
      notes              = nullif(p_debt ->> 'notes', '')
    where id = v_id;

    if not found then
      raise exception 'Borç bulunamadı';
    end if;

    if p_installments is not null then
      delete from public.debt_installments where debt_id = v_id;
    end if;
  end if;

  if p_installments is not null then
    insert into public.debt_installments (debt_id, seq, due_date, amount, paid_at, paid_amount)
    select
      v_id,
      (x ->> 'seq')::integer,
      (x ->> 'due_date')::date,
      (x ->> 'amount')::numeric,
      (x ->> 'paid_at')::date,
      (x ->> 'paid_amount')::numeric
    from jsonb_array_elements(p_installments) as x;
  end if;

  return v_id;
end;
$$;

revoke execute on function public.save_debt(jsonb, jsonb) from public, anon;
grant execute on function public.save_debt(jsonb, jsonb) to authenticated;
