-- Dán toàn bộ file này vào Supabase SQL Editor rồi chạy.
-- Đơn xin nghỉ trên chấm công. Chạy sau 20261227121000_run_hr_payroll.sql.

create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers (id) on delete cascade,
  date_from date not null,
  date_to date not null,
  part text not null default 'ca_ngay' check (part in ('ca_ngay', 'sang', 'chieu')),
  reason text not null check (reason in ('phep_nam', 'hieu_hy', 'om', 'khong_luong', 'nghi_bu')),
  note text not null default '',
  sunday_date date,
  status text not null default 'cho' check (status in ('cho', 'nhan', 'khong', 'huy')),
  review_note text,
  created_by uuid,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (date_to >= date_from),
  check (date_to - date_from < 62),
  check (part = 'ca_ngay' or date_from = date_to),
  check (reason <> 'nghi_bu' or date_from = date_to)
);

create index if not exists leave_requests_dates on public.leave_requests (date_from, date_to);
create index if not exists leave_requests_worker on public.leave_requests (worker_id, date_from);

grant select, insert, update on public.leave_requests to authenticated;

alter table public.leave_requests enable row level security;

drop policy if exists leave_requests_read on public.leave_requests;
create policy leave_requests_read on public.leave_requests for select to authenticated
  using (
    public.is_admin() or public.has_duty('nhan_su') or public.has_duty('duyet_cong')
    or worker_id in (select id from public.workers where profile_id = auth.uid())
  );

drop policy if exists leave_requests_insert on public.leave_requests;
create policy leave_requests_insert on public.leave_requests for insert to authenticated
  with check (
    public.is_admin() or public.has_duty('nhan_su') or public.has_duty('duyet_cong')
    or (status = 'cho' and worker_id in (select id from public.workers where profile_id = auth.uid()))
  );

drop policy if exists leave_requests_update on public.leave_requests;
create policy leave_requests_update on public.leave_requests for update to authenticated
  using (
    public.is_admin() or public.has_duty('nhan_su') or public.has_duty('duyet_cong')
    or (status = 'cho' and worker_id in (select id from public.workers where profile_id = auth.uid()))
  )
  with check (
    public.is_admin() or public.has_duty('nhan_su') or public.has_duty('duyet_cong')
    or (status = 'huy' and worker_id in (select id from public.workers where profile_id = auth.uid()))
  );

create or replace function public.leave_requests_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  reviewer boolean := public.is_admin() or public.has_duty('nhan_su') or public.has_duty('duyet_cong');
begin
  if exists (
    select 1 from public.attendance_closes c
    where c.period between to_char(new.date_from, 'YYYY-MM') and to_char(new.date_to, 'YYYY-MM')
  ) then
    raise exception 'Tháng này đã chốt công. Không sửa đơn nghỉ.';
  end if;
  if tg_op = 'UPDATE' and exists (
    select 1 from public.attendance_closes c
    where c.period between to_char(old.date_from, 'YYYY-MM') and to_char(old.date_to, 'YYYY-MM')
  ) then
    raise exception 'Tháng này đã chốt công. Không sửa đơn nghỉ.';
  end if;
  if reviewer then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'cho' then
      raise exception 'Đơn nghỉ mới phải chờ duyệt.';
    end if;
    return new;
  end if;
  if old.status <> 'cho' or new.status <> 'huy'
    or new.worker_id <> old.worker_id
    or new.date_from <> old.date_from
    or new.date_to <> old.date_to
    or new.part <> old.part
    or new.reason <> old.reason
    or new.note is distinct from old.note
    or new.sunday_date is distinct from old.sunday_date
    or new.review_note is distinct from old.review_note
    or new.reviewed_by is distinct from old.reviewed_by
    or new.reviewed_at is distinct from old.reviewed_at
    or new.created_by is distinct from old.created_by then
    raise exception 'Chỉ hủy được đơn đang chờ duyệt.';
  end if;
  return new;
end;
$$;

drop trigger if exists leave_requests_guard on public.leave_requests;
create trigger leave_requests_guard
before insert or update on public.leave_requests
for each row execute function public.leave_requests_guard();
