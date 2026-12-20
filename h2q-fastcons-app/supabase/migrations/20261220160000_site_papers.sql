-- Hồ sơ vào cổng: ô quyền admin hiện trường và an toàn, giấy người/máy/công trình,
-- danh sách vào cổng và xe theo ngày. Chỉ ghi nhận, không chặn chạy việc.
-- Chạy sau file dùng lại công trình thực địa, trên project uaxdbaeyhqcyllksrfiu.
-- Tạo project_staff nếu cơ sở đang chạy chưa có bảng này.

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

alter table public.profiles drop constraint if exists profiles_duties_known;
alter table public.profiles add constraint profiles_duties_known
  check (duties <@ array['thi_cong', 'kiem_soat', 'quan_ly', 'bao_gia', 'ke_toan', 'ke_toan_truong', 'nhan_su', 'an_toan']::text[]);

alter table public.worker_safety add column if not exists kind text;
alter table public.worker_safety add column if not exists paper_no text;
alter table public.worker_safety add column if not exists file_url text;

drop policy if exists worker_safety_read on public.worker_safety;
create policy worker_safety_read on public.worker_safety for select to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('an_toan') or public.has_duty('quan_ly'));
drop policy if exists worker_safety_write on public.worker_safety;
create policy worker_safety_write on public.worker_safety for all to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('an_toan'))
  with check (public.has_duty('nhan_su') or public.has_duty('an_toan'));

create table if not exists public.machine_papers (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment (id) on delete cascade,
  kind text not null,
  title text not null,
  paper_no text,
  issued_on date,
  expires_on date,
  file_url text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.project_papers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind text not null,
  title text not null,
  paper_no text,
  issued_on date,
  expires_on date,
  file_url text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.gate_people (
  project_id uuid not null references public.projects (id) on delete cascade,
  worker_id uuid not null references public.workers (id) on delete cascade,
  added_on date not null default current_date,
  primary key (project_id, worker_id)
);

create table if not exists public.gate_machines (
  project_id uuid not null references public.projects (id) on delete cascade,
  equipment_id uuid not null references public.equipment (id) on delete cascade,
  added_on date not null default current_date,
  primary key (project_id, equipment_id)
);

create table if not exists public.day_vehicles (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  equipment_id uuid not null references public.equipment (id) on delete cascade,
  work_date date not null,
  unique (project_id, equipment_id, work_date)
);

grant select, insert, update, delete on public.machine_papers, public.project_papers, public.gate_people, public.gate_machines, public.day_vehicles to authenticated;

alter table public.machine_papers enable row level security;
alter table public.project_papers enable row level security;
alter table public.gate_people enable row level security;
alter table public.gate_machines enable row level security;
alter table public.day_vehicles enable row level security;

drop policy if exists machine_papers_read on public.machine_papers;
create policy machine_papers_read on public.machine_papers for select to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('an_toan') or public.has_duty('quan_ly'));
drop policy if exists machine_papers_write on public.machine_papers;
create policy machine_papers_write on public.machine_papers for all to authenticated
  using (public.has_duty('an_toan'))
  with check (public.has_duty('an_toan'));

drop policy if exists project_papers_read on public.project_papers;
create policy project_papers_read on public.project_papers for select to authenticated
  using (
    public.has_duty('nhan_su')
    or public.has_duty('an_toan')
    or (public.has_duty('quan_ly') and public.is_project_member(project_id))
  );
drop policy if exists project_papers_write on public.project_papers;
create policy project_papers_write on public.project_papers for all to authenticated
  using (public.has_duty('an_toan'))
  with check (public.has_duty('an_toan'));

drop policy if exists gate_people_read on public.gate_people;
create policy gate_people_read on public.gate_people for select to authenticated
  using (
    public.has_duty('nhan_su')
    or public.has_duty('an_toan')
    or (public.has_duty('quan_ly') and public.is_project_member(project_id))
  );
drop policy if exists gate_people_write on public.gate_people;
create policy gate_people_write on public.gate_people for all to authenticated
  using (public.has_duty('an_toan'))
  with check (public.has_duty('an_toan'));

drop policy if exists gate_machines_read on public.gate_machines;
create policy gate_machines_read on public.gate_machines for select to authenticated
  using (
    public.has_duty('nhan_su')
    or public.has_duty('an_toan')
    or (public.has_duty('quan_ly') and public.is_project_member(project_id))
  );
drop policy if exists gate_machines_write on public.gate_machines;
create policy gate_machines_write on public.gate_machines for all to authenticated
  using (public.has_duty('an_toan'))
  with check (public.has_duty('an_toan'));

drop policy if exists day_vehicles_read on public.day_vehicles;
create policy day_vehicles_read on public.day_vehicles for select to authenticated
  using (
    public.has_duty('nhan_su')
    or public.has_duty('an_toan')
    or (public.has_duty('quan_ly') and public.is_project_member(project_id))
  );
drop policy if exists day_vehicles_write on public.day_vehicles;
create policy day_vehicles_write on public.day_vehicles for all to authenticated
  using (public.has_duty('an_toan'))
  with check (public.has_duty('an_toan'));

drop policy if exists equipment_papers_read on public.equipment;
create policy equipment_papers_read on public.equipment for select to authenticated
  using (public.has_duty('an_toan') or public.has_duty('nhan_su'));

drop policy if exists projects_select_safety on public.projects;
create policy projects_select_safety on public.projects for select to authenticated
  using (public.has_duty('an_toan'));

drop policy if exists tasks_select_safety on public.tasks;
create policy tasks_select_safety on public.tasks for select to authenticated
  using (public.has_duty('an_toan'));

drop policy if exists diaries_select_safety on public.diaries;
create policy diaries_select_safety on public.diaries for select to authenticated
  using (public.has_duty('an_toan'));

drop policy if exists attendance_read_safety on public.attendance;
create policy attendance_read_safety on public.attendance for select to authenticated
  using (public.has_duty('an_toan'));

drop policy if exists project_staff_read_safety on public.project_staff;
create policy project_staff_read_safety on public.project_staff for select to authenticated
  using (public.has_duty('an_toan'));

notify pgrst, 'reload schema';
