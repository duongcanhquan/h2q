-- Quản lý thêm được khách hàng và công nhân ngay khi tạo hoặc sửa dự án.
-- Chạy file này trên Supabase sau các migration trước.

drop policy if exists customers_insert_office on public.customers;
create policy customers_insert_office on public.customers
  for insert to authenticated
  with check (public.is_admin() or public.has_duty('quan_ly'));

drop policy if exists workers_insert_office on public.workers;
create policy workers_insert_office on public.workers
  for insert to authenticated
  with check (public.is_admin() or public.has_duty('quan_ly'));
