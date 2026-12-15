-- Kỹ sư thi công được thêm hạng mục trên công trình mình được vào.
-- Ngày kế hoạch vẫn do quản lý sửa. Chạy file này trên project uaxdbaeyhqcyllksrfiu.

drop policy if exists tasks_insert_field on public.tasks;
create policy tasks_insert_field on public.tasks
  for insert to authenticated
  with check (public.has_duty('thi_cong') and public.is_project_member(project_id));
