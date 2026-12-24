-- Dán toàn bộ file này vào Supabase SQL Editor rồi chạy.
-- Tự chấm công người công ty, phủ quyết, chốt tháng.
-- GPS nằm bảng riêng, chỉ admin hệ thống đọc.

alter table public.attendance add column if not exists review_status text not null default 'dong_y';
alter table public.attendance add column if not exists source text not null default 'ky_su';
alter table public.attendance add column if not exists shift_kind text not null default 'ca';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'attendance_review_status_check'
  ) then
    alter table public.attendance
      add constraint attendance_review_status_check check (review_status in ('dong_y', 'phu_quyet'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'attendance_source_check'
  ) then
    alter table public.attendance
      add constraint attendance_source_check check (source in ('ky_su', 'tu_cham'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'attendance_shift_kind_check'
  ) then
    alter table public.attendance
      add constraint attendance_shift_kind_check check (shift_kind in ('ca', 'tang_ca'));
  end if;
end $$;

create table if not exists public.staff_punches (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  work_date date not null,
  kind text not null check (kind in ('vao', 'tan', 'tang_ca_vao', 'tang_ca_ra')),
  punched_at timestamptz not null default now(),
  clock_hm text not null,
  review_status text not null default 'dong_y' check (review_status in ('dong_y', 'phu_quyet')),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  unique (worker_id, work_date, kind)
);

create table if not exists public.staff_punch_gps (
  punch_id uuid primary key references public.staff_punches (id) on delete cascade,
  lat double precision,
  lng double precision,
  accuracy double precision,
  meters integer,
  flag text not null default 'thieu' check (flag in ('khop', 'lech', 'thieu', 'nghi_ao', 'yeu')),
  label text not null default 'Thiếu vị trí'
);

create table if not exists public.attendance_closes (
  period text primary key check (period ~ '^\d{4}-\d{2}$'),
  closed_by uuid references auth.users (id) on delete set null,
  closed_at timestamptz not null default now()
);

create index if not exists staff_punches_date_idx on public.staff_punches (work_date desc, worker_id);
create index if not exists staff_punches_project_idx on public.staff_punches (project_id, work_date desc);

grant select, insert, update, delete on public.staff_punches to authenticated;
grant select, insert, update, delete on public.staff_punch_gps to authenticated;
grant select, insert, update, delete on public.attendance_closes to authenticated;

alter table public.staff_punches enable row level security;
alter table public.staff_punch_gps enable row level security;
alter table public.attendance_closes enable row level security;

drop policy if exists staff_punches_read on public.staff_punches;
create policy staff_punches_read on public.staff_punches
  for select to authenticated
  using (
    public.is_admin()
    or public.has_duty('nhan_su')
    or public.has_duty('quan_ly')
    or exists (
      select 1 from public.workers
      where workers.id = staff_punches.worker_id
        and workers.profile_id = auth.uid()
    )
  );

drop policy if exists staff_punches_insert on public.staff_punches;
create policy staff_punches_insert on public.staff_punches
  for insert to authenticated
  with check (
    exists (
      select 1 from public.workers
      where workers.id = staff_punches.worker_id
        and workers.profile_id = auth.uid()
    )
  );

drop policy if exists staff_punches_admin on public.staff_punches;
create policy staff_punches_admin on public.staff_punches
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists staff_punch_gps_admin on public.staff_punch_gps;
create policy staff_punch_gps_admin on public.staff_punch_gps
  for select to authenticated
  using (public.is_admin());

drop policy if exists staff_punch_gps_insert on public.staff_punch_gps;
create policy staff_punch_gps_insert on public.staff_punch_gps
  for insert to authenticated
  with check (
    exists (
      select 1 from public.staff_punches
      join public.workers on workers.id = staff_punches.worker_id
      where staff_punches.id = staff_punch_gps.punch_id
        and workers.profile_id = auth.uid()
    )
  );

drop policy if exists workers_read_own on public.workers;
create policy workers_read_own on public.workers
  for select to authenticated
  using (profile_id = auth.uid());

drop policy if exists attendance_closes_read on public.attendance_closes;
create policy attendance_closes_read on public.attendance_closes
  for select to authenticated
  using (true);

drop policy if exists attendance_closes_write on public.attendance_closes;
create policy attendance_closes_write on public.attendance_closes
  for all to authenticated
  using (public.is_admin() or public.has_duty('nhan_su'))
  with check (public.is_admin() or public.has_duty('nhan_su'));
