-- Kỹ sư được vào công trình thì cập nhật được ngày thực tế của hạng mục.
-- Kế hoạch ngày vẫn do quản lý ghi. Chạy file này trên project uaxdbaeyhqcyllksrfiu.

drop policy if exists tasks_update_field on public.tasks;
create policy tasks_update_field on public.tasks
  for update to authenticated
  using (public.has_duty('thi_cong') and public.is_project_member(project_id))
  with check (public.has_duty('thi_cong') and public.is_project_member(project_id));
