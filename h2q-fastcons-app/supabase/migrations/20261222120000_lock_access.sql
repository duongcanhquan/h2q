-- Khóa quyền đọc mở còn sót từ file gốc.
-- Sổ văn phòng chỉ quản lý. Giá, kho, công văn không còn using (true).
-- Ảnh hiện trường chỉ người đã đăng nhập mới tải được qua ứng dụng.
-- Chạy trên project uaxdbaeyhqcyllksrfiu SAU KHI đã deploy bản app có /api/files.

drop policy if exists prices_read on public.material_prices;
drop policy if exists prices_duty on public.material_prices;
create policy prices_duty on public.material_prices
  for all to authenticated
  using (public.has_duty('quan_ly'))
  with check (public.has_duty('quan_ly'));

drop policy if exists letters_select on public.letters;
drop policy if exists letters_duty on public.letters;
create policy letters_duty on public.letters
  for all to authenticated
  using (public.has_duty('quan_ly'))
  with check (public.has_duty('quan_ly'));

drop policy if exists locations_read on public.stock_locations;
drop policy if exists items_read on public.stock_items;
drop policy if exists moves_read on public.stock_moves;
drop policy if exists move_lines_read on public.stock_move_lines;
drop policy if exists locations_duty on public.stock_locations;
drop policy if exists items_duty on public.stock_items;
create policy locations_duty on public.stock_locations
  for all to authenticated
  using (public.has_duty('quan_ly'))
  with check (public.has_duty('quan_ly'));
create policy items_duty on public.stock_items
  for all to authenticated
  using (public.has_duty('quan_ly'))
  with check (public.has_duty('quan_ly'));
drop policy if exists moves_duty on public.stock_moves;
create policy moves_duty on public.stock_moves
  for select to authenticated
  using (public.has_duty('quan_ly'));
drop policy if exists move_lines_duty on public.stock_move_lines;
create policy move_lines_duty on public.stock_move_lines
  for select to authenticated
  using (public.has_duty('quan_ly'));

drop policy if exists workers_read on public.workers;
drop policy if exists workers_read_duty on public.workers;
create policy workers_read_duty on public.workers
  for select to authenticated
  using (
    public.has_duty('thi_cong')
    or public.has_duty('kiem_soat')
    or public.has_duty('quan_ly')
    or public.has_duty('nhan_su')
    or public.has_duty('an_toan')
    or public.has_duty('ke_toan')
    or public.has_duty('ke_toan_truong')
  );

drop policy if exists measurements_insert on public.measurements;
create policy measurements_insert on public.measurements
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.is_project_member(project_id)
    and public.has_duty('thi_cong')
    and approval_status in ('Draft', 'Pending Approval')
  );

update storage.buckets
set public = false
where id = 'site-photos';

drop policy if exists site_photos_read on storage.objects;
create policy site_photos_read on storage.objects
  for select to authenticated
  using (bucket_id = 'site-photos');

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'measurements_sync'
  ) then
    execute 'drop policy if exists "measurements_sync_select" on public.measurements_sync';
  end if;
end $$;
