-- Dán toàn bộ file này vào Supabase SQL Editor rồi chạy.
-- Sổ nhà cung cấp: hạng mục, gắn khách, dòng hàng, lần khảo giá.
-- Tạo bảng trước, rồi quyền, rồi hạng mục sẵn.

alter table public.suppliers add column if not exists address text;
alter table public.suppliers add column if not exists area text;
alter table public.suppliers add column if not exists map_url text;
alter table public.suppliers add column if not exists note text;

create table if not exists public.catalog_groups (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('vat_lieu', 'may_moc')),
  name text not null,
  sort_no integer not null default 0,
  unique (kind, name)
);

create table if not exists public.supplier_customers (
  supplier_id uuid not null references public.suppliers (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  primary key (supplier_id, customer_id)
);

create table if not exists public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers (id) on delete cascade,
  group_id uuid not null references public.catalog_groups (id) on delete restrict,
  name text not null,
  unit text,
  deal text not null default 'ban' check (deal in ('ban', 'thue')),
  rent_unit text,
  created_at timestamptz not null default now()
);

create table if not exists public.catalog_quotes (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.catalog_items (id) on delete cascade,
  price numeric not null default 0,
  note text not null,
  photo_1 text,
  photo_2 text,
  quoted_on date not null default current_date,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists catalog_items_supplier_idx on public.catalog_items (supplier_id, group_id);
create index if not exists catalog_quotes_item_idx on public.catalog_quotes (item_id, quoted_on desc, created_at desc);
create index if not exists supplier_customers_customer_idx on public.supplier_customers (customer_id);

grant select, insert, update, delete on public.catalog_groups to authenticated;
grant select, insert, update, delete on public.supplier_customers to authenticated;
grant select, insert, update, delete on public.catalog_items to authenticated;
grant select, insert, update, delete on public.catalog_quotes to authenticated;

alter table public.catalog_groups enable row level security;
alter table public.supplier_customers enable row level security;
alter table public.catalog_items enable row level security;
alter table public.catalog_quotes enable row level security;

drop policy if exists catalog_groups_office on public.catalog_groups;
create policy catalog_groups_office on public.catalog_groups
  for all to authenticated
  using (public.is_admin() or public.has_duty('quan_ly'))
  with check (public.is_admin() or public.has_duty('quan_ly'));

drop policy if exists supplier_customers_office on public.supplier_customers;
create policy supplier_customers_office on public.supplier_customers
  for all to authenticated
  using (public.is_admin() or public.has_duty('quan_ly'))
  with check (public.is_admin() or public.has_duty('quan_ly'));

drop policy if exists catalog_items_office on public.catalog_items;
create policy catalog_items_office on public.catalog_items
  for all to authenticated
  using (public.is_admin() or public.has_duty('quan_ly'))
  with check (public.is_admin() or public.has_duty('quan_ly'));

drop policy if exists catalog_quotes_office on public.catalog_quotes;
create policy catalog_quotes_office on public.catalog_quotes
  for all to authenticated
  using (public.is_admin() or public.has_duty('quan_ly'))
  with check (public.is_admin() or public.has_duty('quan_ly'));

insert into public.catalog_groups (kind, name, sort_no) values
  ('vat_lieu', 'Sắt thép', 1),
  ('vat_lieu', 'Xi măng, vữa', 2),
  ('vat_lieu', 'Cát, đá, cấp phối', 3),
  ('vat_lieu', 'Gạch, block', 4),
  ('vat_lieu', 'Bê tông', 5),
  ('vat_lieu', 'Cốp pha, giàn giáo', 6),
  ('vat_lieu', 'Tôn, mái, panel', 7),
  ('vat_lieu', 'Sơn, chống thấm', 8),
  ('vat_lieu', 'Điện', 9),
  ('vat_lieu', 'Nước, ống', 10),
  ('vat_lieu', 'Nhôm kính', 11),
  ('vat_lieu', 'Hoàn thiện', 12),
  ('vat_lieu', 'Gỗ', 13),
  ('vat_lieu', 'Bảo hộ, an toàn', 14),
  ('vat_lieu', 'Công cụ, máy', 15),
  ('vat_lieu', 'Khác', 16),
  ('may_moc', 'Máy đào, xúc', 1),
  ('may_moc', 'Máy ủi, lu', 2),
  ('may_moc', 'Cẩu, nâng', 3),
  ('may_moc', 'Xe vận chuyển', 4),
  ('may_moc', 'Máy trộn, bơm bê tông', 5),
  ('may_moc', 'Máy cắt, khoan, mài', 6),
  ('may_moc', 'Máy hàn', 7),
  ('may_moc', 'Máy phát điện', 8),
  ('may_moc', 'Máy nén khí', 9),
  ('may_moc', 'Giàn giáo, vận thăng', 10),
  ('may_moc', 'Đầm, thước, máy đo', 11),
  ('may_moc', 'Máy bơm nước', 12),
  ('may_moc', 'Máy khác', 13)
on conflict (kind, name) do nothing;
