-- Lưu lý do mỗi lần chấm công bị chặn vì thiếu vị trí.
-- Nhân viên chỉ ghi thêm lỗi của chính mình. Chỉ admin hệ thống đọc, giống bảng GPS.
-- Chạy sau 20261224101000_run_staff_clock.sql.

create table if not exists public.staff_gps_fails (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  work_date date not null,
  kind text not null check (kind in ('vao', 'tan')),
  clock_hm text not null check (clock_hm ~ '^[0-2][0-9]:[0-5][0-9]$'),
  reason text not null check (reason in ('tu_choi', 'het_gio', 'khong_bat', 'khong_ho_tro', 'khong_gui')),
  device text not null default '' check (device in ('', 'dien_thoai', 'may_tinh')),
  created_at timestamptz not null default now(),
  unique (worker_id, work_date, kind, reason)
);

create index if not exists staff_gps_fails_date_idx on public.staff_gps_fails (work_date desc);

alter table public.staff_gps_fails enable row level security;
revoke all on public.staff_gps_fails from anon, authenticated;
grant select, insert on public.staff_gps_fails to authenticated;
grant select, insert, update, delete on public.staff_gps_fails to service_role;

drop policy if exists staff_gps_fails_admin on public.staff_gps_fails;
create policy staff_gps_fails_admin on public.staff_gps_fails
  for select to authenticated
  using (public.is_admin());

drop policy if exists staff_gps_fails_insert on public.staff_gps_fails;
create policy staff_gps_fails_insert on public.staff_gps_fails
  for insert to authenticated
  with check (
    work_date between (now() at time zone 'Asia/Ho_Chi_Minh')::date - 1
      and (now() at time zone 'Asia/Ho_Chi_Minh')::date
    and exists (
      select 1 from public.workers
      where workers.id = staff_gps_fails.worker_id
        and workers.profile_id = (select auth.uid())
    )
  );
