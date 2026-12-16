-- Quản lý kho được xem và cập nhật toàn bộ thiết bị của công ty.
-- Kiểm soát hiện trường vẫn giữ quyền cũ trên thiết bị của công trình mình.

drop policy if exists equipment_yard on public.equipment;
create policy equipment_yard on public.equipment
  for all to authenticated
  using (public.has_duty('quan_ly'))
  with check (public.has_duty('quan_ly'));
