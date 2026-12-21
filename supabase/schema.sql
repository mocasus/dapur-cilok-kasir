-- =========================================================================
-- Kasir Dapur Cilok v2 — Supabase Schema (Jalankan sekali di SQL Editor)
-- =========================================================================

-- 1. Pengaturan toko (1 baris default)
create table if not exists public.store_settings (
  id text primary key default 'default',
  name text not null default 'Dapur Cilok',
  addr text not null default '',
  phone text not null default '',
  footer text not null default '',
  wifi_text text not null default '',
  qr_mode text not null default 'wifi',
  qr_ssid text not null default '',
  qr_pass text not null default '',
  qr_url text not null default '',
  paper text not null default '58',
  show_logo_in_receipt boolean not null default true,
  auto_print_mode text not null default 'both',
  sound_feedback boolean not null default true,
  categories jsonb,
  owner_pin text not null default '',
  updated_at timestamptz not null default now()
);

-- Migrasi aman untuk database lama
alter table public.store_settings add column if not exists auto_print_mode text not null default 'both';
alter table public.store_settings add column if not exists sound_feedback boolean not null default true;
alter table public.store_settings add column if not exists categories jsonb;

-- 2. Katalog produk / menu
create table if not exists public.products (
  id text primary key,
  cat text not null default 'Lainnya',
  name text not null,
  price integer not null default 0,
  "desc" text not null default '',
  image text not null default '',
  best_seller boolean not null default false,
  customizable boolean not null default false,
  sold_out boolean not null default false,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

-- 3. Riwayat transaksi
create table if not exists public.transactions (
  id text primary key,
  no integer not null default 0,
  at_ms bigint not null,
  queue_date text not null default '',
  order_type text not null default 'dine_in',
  customer_name text not null default '',
  cashier text not null default '',
  role text not null default 'karyawan',
  store_snapshot jsonb not null default '{}'::jsonb,
  wifi_text text not null default '',
  qr_text text not null default '',
  qr_caption text not null default '',
  items jsonb not null default '[]'::jsonb,
  subtotal integer not null default 0,
  discount integer not null default 0,
  total integer not null default 0,
  method text not null default 'Tunai',
  cash integer not null default 0,
  change_amt integer not null default 0,
  voided boolean not null default false,
  void_reason text not null default '',
  void_at_ms bigint,
  void_by text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists transactions_at_ms_idx on public.transactions (at_ms desc);
create index if not exists transactions_queue_date_idx on public.transactions (queue_date);

-- 4. Antrian sementara (Hold / Open bill)
create table if not exists public.held_orders (
  id text primary key,
  no integer not null default 0,
  at_ms bigint not null,
  queue_date text not null default '',
  order_type text not null default 'dine_in',
  customer_name text not null default '',
  discount integer not null default 0,
  cashier text not null default '',
  lines jsonb not null default '[]'::jsonb,
  items jsonb not null default '[]'::jsonb,
  subtotal integer not null default 0,
  total integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4b. Shift kasir (buka/tutup laci kas & Z-report)
create table if not exists public.shifts (
  id text primary key,
  opened_at_ms bigint not null,
  closed_at_ms bigint,
  queue_date text not null default '',
  opened_by text not null default '',
  closed_by text not null default '',
  opening_cash integer not null default 0,
  expected_cash integer,
  actual_cash integer,
  diff_cash integer,
  sales_tunai integer not null default 0,
  sales_qris integer not null default 0,
  sales_total integer not null default 0,
  txn_count integer not null default 0,
  void_count integer not null default 0,
  cash_out_total integer not null default 0,
  note text not null default '',
  status text not null default 'open',
  updated_at timestamptz not null default now()
);

create index if not exists shifts_opened_at_ms_idx on public.shifts (opened_at_ms desc);

-- 4c. Kas keluar / pergerakan kas laci
create table if not exists public.cash_movements (
  id text primary key,
  shift_id text,
  at_ms bigint not null,
  queue_date text not null default '',
  type text not null default 'out',
  category text not null default 'Lainnya',
  amount integer not null default 0,
  note text not null default '',
  cashier text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists cash_movements_at_ms_idx on public.cash_movements (at_ms desc);

-- 5. RLS (untuk aplikasi kasir 1 warung berbasis PIN owner)
alter table public.store_settings enable row level security;
alter table public.products enable row level security;
alter table public.transactions enable row level security;
alter table public.held_orders enable row level security;
alter table public.shifts enable row level security;
alter table public.cash_movements enable row level security;

drop policy if exists "public_all_store_settings" on public.store_settings;
create policy "public_all_store_settings" on public.store_settings for all using (true) with check (true);

drop policy if exists "public_all_products" on public.products;
create policy "public_all_products" on public.products for all using (true) with check (true);

drop policy if exists "public_all_transactions" on public.transactions;
create policy "public_all_transactions" on public.transactions for all using (true) with check (true);

drop policy if exists "public_all_held_orders" on public.held_orders;
create policy "public_all_held_orders" on public.held_orders for all using (true) with check (true);

drop policy if exists "public_all_shifts" on public.shifts;
create policy "public_all_shifts" on public.shifts for all using (true) with check (true);

drop policy if exists "public_all_cash_movements" on public.cash_movements;
create policy "public_all_cash_movements" on public.cash_movements for all using (true) with check (true);

-- 6. Storage bucket foto menu (public read, bebas upload dari app kasir)
insert into storage.buckets (id, name, public)
values ('menu-photos', 'menu-photos', true)
on conflict (id) do update set public = true;

drop policy if exists "public_read_menu_photos" on storage.objects;
create policy "public_read_menu_photos" on storage.objects
  for select using (bucket_id = 'menu-photos');

drop policy if exists "public_write_menu_photos" on storage.objects;
create policy "public_write_menu_photos" on storage.objects
  for insert with check (bucket_id = 'menu-photos');

drop policy if exists "public_update_menu_photos" on storage.objects;
create policy "public_update_menu_photos" on storage.objects
  for update using (bucket_id = 'menu-photos') with check (bucket_id = 'menu-photos');

drop policy if exists "public_delete_menu_photos" on storage.objects;
create policy "public_delete_menu_photos" on storage.objects
  for delete using (bucket_id = 'menu-photos');

-- 7. Aktifkan Realtime Sync antar perangkat
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'store_settings'
  ) then
    alter publication supabase_realtime add table public.store_settings;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'products'
  ) then
    alter publication supabase_realtime add table public.products;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'transactions'
  ) then
    alter publication supabase_realtime add table public.transactions;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'held_orders'
  ) then
    alter publication supabase_realtime add table public.held_orders;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shifts'
  ) then
    alter publication supabase_realtime add table public.shifts;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'cash_movements'
  ) then
    alter publication supabase_realtime add table public.cash_movements;
  end if;
end $$;
