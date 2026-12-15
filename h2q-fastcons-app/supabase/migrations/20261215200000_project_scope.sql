-- Công trình chỉ hiện với người được phân công. Admin vẫn thấy toàn bộ.
-- Nhân sự vẫn đọc được tên công trình để phân công tài khoản.
-- Chạy trên project uaxdbaeyhqcyllksrfiu.

drop policy if exists projects_select_duty on public.projects;
drop policy if exists projects_select_hr on public.projects;
create policy projects_select_hr on public.projects
  for select to authenticated
  using (public.has_duty('nhan_su'));

drop policy if exists projects_update_duty on public.projects;
create policy projects_update_duty on public.projects
  for update to authenticated
  using (public.has_duty('quan_ly') and public.is_project_member(id))
  with check (public.has_duty('quan_ly') and public.is_project_member(id));

drop policy if exists tasks_select_duty on public.tasks;
create policy tasks_select_duty on public.tasks
  for select to authenticated
  using (public.has_duty('quan_ly') and public.is_project_member(project_id));
drop policy if exists tasks_write_duty on public.tasks;
create policy tasks_write_duty on public.tasks
  for insert to authenticated
  with check (public.has_duty('quan_ly') and public.is_project_member(project_id));
drop policy if exists tasks_update_duty on public.tasks;
create policy tasks_update_duty on public.tasks
  for update to authenticated
  using (public.has_duty('quan_ly') and public.is_project_member(project_id))
  with check (public.has_duty('quan_ly') and public.is_project_member(project_id));
drop policy if exists tasks_delete_duty on public.tasks;
create policy tasks_delete_duty on public.tasks
  for delete to authenticated
  using (public.has_duty('quan_ly') and public.is_project_member(project_id));

drop policy if exists boq_select_duty on public.boq_items;
create policy boq_select_duty on public.boq_items
  for select to authenticated
  using (public.has_duty('quan_ly') and public.is_project_member(project_id));
drop policy if exists boq_write_duty on public.boq_items;
create policy boq_write_duty on public.boq_items
  for all to authenticated
  using (public.has_duty('quan_ly') and public.is_project_member(project_id))
  with check (public.has_duty('quan_ly') and public.is_project_member(project_id));

drop policy if exists boq_headers_duty on public.boq_headers;
create policy boq_headers_duty on public.boq_headers
  for all to authenticated
  using (public.has_duty('quan_ly') and public.is_project_member(project_id))
  with check (public.has_duty('quan_ly') and public.is_project_member(project_id));
drop policy if exists packages_duty on public.work_packages;
create policy packages_duty on public.work_packages
  for all to authenticated
  using (public.has_duty('quan_ly') and public.is_project_member(project_id))
  with check (public.has_duty('quan_ly') and public.is_project_member(project_id));
drop policy if exists orders_duty on public.work_orders;
create policy orders_duty on public.work_orders
  for all to authenticated
  using (public.has_duty('quan_ly') and public.is_project_member(project_id))
  with check (public.has_duty('quan_ly') and public.is_project_member(project_id));
drop policy if exists order_lines_duty on public.work_order_lines;
create policy order_lines_duty on public.work_order_lines
  for all to authenticated
  using (
    public.has_duty('quan_ly')
    and exists (
      select 1 from public.work_orders w
      where w.id = work_order_id and public.is_project_member(w.project_id)
    )
  )
  with check (
    public.has_duty('quan_ly')
    and exists (
      select 1 from public.work_orders w
      where w.id = work_order_id and public.is_project_member(w.project_id)
    )
  );
drop policy if exists changes_duty on public.scope_changes;
create policy changes_duty on public.scope_changes
  for all to authenticated
  using (public.has_duty('quan_ly') and public.is_project_member(project_id))
  with check (public.has_duty('quan_ly') and public.is_project_member(project_id));

drop policy if exists payment_cert_duty on public.payment_certificates;
create policy payment_cert_duty on public.payment_certificates
  for all to authenticated
  using (public.has_duty('ke_toan') and public.is_project_member(project_id))
  with check (public.has_duty('ke_toan') and public.is_project_member(project_id));
drop policy if exists payment_line_duty on public.payment_lines;
create policy payment_line_duty on public.payment_lines
  for all to authenticated
  using (
    public.has_duty('ke_toan')
    and exists (
      select 1 from public.payment_certificates c
      where c.id = certificate_id and public.is_project_member(c.project_id)
    )
  )
  with check (
    public.has_duty('ke_toan')
    and exists (
      select 1 from public.payment_certificates c
      where c.id = certificate_id and public.is_project_member(c.project_id)
    )
  );

drop policy if exists uses_duty on public.material_uses;
create policy uses_duty on public.material_uses
  for all to authenticated
  using (public.has_duty('quan_ly') and public.is_project_member(project_id))
  with check (public.has_duty('quan_ly') and public.is_project_member(project_id));
drop policy if exists quotes_duty on public.quotations;
create policy quotes_duty on public.quotations
  for all to authenticated
  using (public.has_duty('quan_ly') and public.is_project_member(project_id))
  with check (public.has_duty('quan_ly') and public.is_project_member(project_id));
drop policy if exists letters_duty on public.letters;
create policy letters_duty on public.letters
  for all to authenticated
  using (public.has_duty('quan_ly') and (project_id is null or public.is_project_member(project_id)))
  with check (public.has_duty('quan_ly') and (project_id is null or public.is_project_member(project_id)));
drop policy if exists crew_jobs_duty on public.crew_jobs;
create policy crew_jobs_duty on public.crew_jobs
  for all to authenticated
  using (public.has_duty('kiem_soat') and public.is_project_member(project_id))
  with check (public.has_duty('kiem_soat') and public.is_project_member(project_id));
drop policy if exists equipment_duty on public.equipment;
create policy equipment_duty on public.equipment
  for all to authenticated
  using (public.has_duty('kiem_soat') and (project_id is null or public.is_project_member(project_id)))
  with check (public.has_duty('kiem_soat') and (project_id is null or public.is_project_member(project_id)));

drop policy if exists members_select_hr on public.project_members;
create policy members_select_hr on public.project_members
  for select to authenticated
  using (public.has_duty('nhan_su'));
