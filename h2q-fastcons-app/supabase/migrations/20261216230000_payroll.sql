-- Hồ sơ lương, thưởng và phiếu đã đưa sang sổ cái.
-- Nhân sự sửa hồ sơ và thưởng. Kế toán và kế toán trưởng xem và ghi sổ.
-- Chạy sau file sổ cái, trên project uaxdbaeyhqcyllksrfiu.

create table if not exists public.pay_terms (
  worker_id uuid primary key references public.workers (id) on delete cascade,
  pay_kind text not null default 'thang' check (pay_kind in ('thang', 'ngay')),
  base_pay numeric not null default 0,
  standard_days numeric not null default 26,
  ot_weekday numeric not null default 1.5,
  ot_weekend numeric not null default 2,
  id_no text,
  started_on date,
  dossier_note text
);

create table if not exists public.pay_adjustments (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers (id) on delete cascade,
  period text not null,
  bonus numeric not null default 0,
  deduction numeric not null default 0,
  note text,
  unique (worker_id, period)
);

create table if not exists public.pay_posts (
  period text primary key,
  journal_code text not null,
  amount numeric not null default 0,
  posted_at timestamptz not null default now()
);

grant select, insert, update, delete on public.pay_terms, public.pay_adjustments, public.pay_posts to authenticated;
alter table public.pay_terms enable row level security;
alter table public.pay_adjustments enable row level security;
alter table public.pay_posts enable row level security;

drop policy if exists pay_terms_read on public.pay_terms;
create policy pay_terms_read on public.pay_terms for select to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'));
drop policy if exists pay_terms_write on public.pay_terms;
create policy pay_terms_write on public.pay_terms for all to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('ke_toan_truong'))
  with check (public.has_duty('nhan_su') or public.has_duty('ke_toan_truong'));

drop policy if exists pay_adjustments_read on public.pay_adjustments;
create policy pay_adjustments_read on public.pay_adjustments for select to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'));
drop policy if exists pay_adjustments_write on public.pay_adjustments;
create policy pay_adjustments_write on public.pay_adjustments for all to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('ke_toan_truong'))
  with check (public.has_duty('nhan_su') or public.has_duty('ke_toan_truong'));

drop policy if exists pay_posts_read on public.pay_posts;
create policy pay_posts_read on public.pay_posts for select to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'));
drop policy if exists pay_posts_write on public.pay_posts;
create policy pay_posts_write on public.pay_posts for all to authenticated
  using (public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'))
  with check (public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'));

drop policy if exists attendance_payroll on public.attendance;
create policy attendance_payroll on public.attendance for select to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'));

drop policy if exists workers_hr on public.workers;
create policy workers_hr on public.workers for all to authenticated
  using (public.has_duty('nhan_su')) with check (public.has_duty('nhan_su'));
