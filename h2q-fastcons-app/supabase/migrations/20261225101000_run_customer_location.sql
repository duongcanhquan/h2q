-- Dán toàn bộ file này vào Supabase SQL Editor rồi chạy.
-- Vị trí nhà máy khách hàng, bán kính chấm công, và khách của lần chấm.
-- Nếu chưa có bảng staff_punches thì vẫn thêm toạ độ khách và quyền sửa.
-- Chạy trước file này nếu chưa chạy: 20261224101000_run_staff_clock.sql

alter table public.customers add column if not exists site_lat double precision;
alter table public.customers add column if not exists site_lng double precision;
alter table public.customers add column if not exists clock_radius_m integer not null default 300;
alter table public.customers add column if not exists map_url text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'customers_clock_radius_m_check'
  ) then
    alter table public.customers
      add constraint customers_clock_radius_m_check check (clock_radius_m >= 50 and clock_radius_m <= 5000);
  end if;
end $$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'staff_punches'
  ) then
    alter table public.staff_punches add column if not exists customer_id uuid references public.customers (id) on delete set null;
    create index if not exists staff_punches_customer_idx on public.staff_punches (customer_id, work_date desc);
  end if;
end $$;

grant select, insert, update on public.customers to authenticated;

drop policy if exists customers_update_office on public.customers;
create policy customers_update_office on public.customers
  for update to authenticated
  using (public.is_admin() or public.has_duty('quan_ly'))
  with check (public.is_admin() or public.has_duty('quan_ly'));
