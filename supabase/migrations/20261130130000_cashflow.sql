-- Faz 2: Kategoriler, gelir/gider kalemleri ve tekrar kayıtları

create type public.category_kind as enum ('income', 'expense', 'both');
create type public.cashflow_kind as enum ('income', 'expense');
create type public.recurrence_frequency as enum ('once', 'weekly', 'monthly', 'yearly');

create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 50),
  color      text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  kind       public.category_kind not null default 'both',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, name)
);

create table public.cashflow_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind          public.cashflow_kind not null,
  name          text not null check (char_length(name) between 1 and 100),
  amount        numeric(14, 2) not null check (amount > 0),
  category_id   uuid,
  frequency     public.recurrence_frequency not null,
  interval      smallint not null default 1 check (interval between 1 and 52),
  day_of_month  smallint check (day_of_month between 1 and 31),
  day_of_week   smallint check (day_of_week between 0 and 6),
  month_of_year smallint check (month_of_year between 1 and 12),
  start_date    date not null,
  end_date      date check (end_date >= start_date),
  is_active     boolean not null default true,
  notes         text check (char_length(notes) <= 1000),
  created_at    timestamptz not null default now(),
  unique (id, user_id),
  -- Kategori silinirse kalem kalır, kategorisiz olur (yalnızca category_id null'lanır).
  foreign key (category_id, user_id) references public.categories (id, user_id)
    on delete set null (category_id)
);

create table public.cashflow_occurrences (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id       uuid not null,
  original_date date not null,
  amount        numeric(14, 2) check (amount > 0),
  due_date      date,
  completed_at  date,
  is_skipped    boolean not null default false,
  created_at    timestamptz not null default now(),
  foreign key (item_id, user_id) references public.cashflow_items (id, user_id) on delete cascade,
  unique (item_id, original_date),
  check (not (is_skipped and completed_at is not null))
);

create index categories_user_idx on public.categories (user_id);
create index cashflow_items_user_idx on public.cashflow_items (user_id);
create index cashflow_occurrences_user_idx on public.cashflow_occurrences (user_id);

alter table public.categories enable row level security;
alter table public.cashflow_items enable row level security;
alter table public.cashflow_occurrences enable row level security;

create policy categories_owner on public.categories
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy cashflow_items_owner on public.cashflow_items
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy cashflow_occurrences_owner on public.cashflow_occurrences
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
