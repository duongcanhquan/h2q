-- Người được gán vào một công trình: nhân công và kỹ sư quản lý.
-- Kỹ sư quản lý (thành viên vai trò admin của đúng công trình) được sửa công trình đó.
-- Chạy file này trên Supabase sau các migration trước.

create table if not exists public.project_staff (
  project_id uuid not null references public.projects (id) on delete cascade,
  worker_id uuid not null references public.workers (id) on delete cascade,
  role text not null default 'nhan_cong',
  primary key (project_id, worker_id),
  constraint project_staff_role check (role in ('nhan_cong', 'ky_su'))
);

grant select, insert, update, delete on public.project_staff to authenticated;
alter table public.project_staff enable row level security;

drop policy if exists project_staff_read on public.project_staff;
create policy project_staff_read on public.project_staff
  for select to authenticated
  using (
    public.is_admin()
    or public.has_duty('quan_ly')
    or public.has_duty('thi_cong')
    or public.has_duty('kiem_soat')
    or public.is_project_member(project_id)
  );

drop policy if exists project_staff_write on public.project_staff;
create policy project_staff_write on public.project_staff
  for all to authenticated
  using (public.is_admin() or public.has_duty('quan_ly'))
  with check (public.is_admin() or public.has_duty('quan_ly'));

drop policy if exists projects_update_site_manager on public.projects;
create policy projects_update_site_manager on public.projects
  for update to authenticated
  using (
    exists (
      select 1 from public.project_members m
      where m.project_id = projects.id
        and m.user_id = auth.uid()
        and m.member_role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.project_members m
      where m.project_id = projects.id
        and m.user_id = auth.uid()
        and m.member_role = 'admin'
    )
  );
