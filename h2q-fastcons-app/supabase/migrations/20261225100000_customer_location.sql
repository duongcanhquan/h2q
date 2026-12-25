-- Vị trí nhà máy của khách hàng. Dùng để so điểm danh và nhà cung cấp.
-- Chạy trên Supabase sau các file chấm công và sổ nhà cung cấp.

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

alter table public.staff_punches add column if not exists customer_id uuid references public.customers (id) on delete set null;
create index if not exists staff_punches_customer_idx on public.staff_punches (customer_id, work_date desc);

drop policy if exists customers_update_office on public.customers;
create policy customers_update_office on public.customers
  for update to authenticated
  using (public.is_admin() or public.has_duty('quan_ly'))
  with check (public.is_admin() or public.has_duty('quan_ly'));
