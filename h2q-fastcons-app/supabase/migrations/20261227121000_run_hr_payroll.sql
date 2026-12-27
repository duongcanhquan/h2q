-- Dán toàn bộ file này vào SQL Editor của Supabase rồi chạy một lần.
-- Superadmin, hồ sơ 3P, cài đặt lương, yêu cầu chấm công, kỳ lương.
-- Không chạy file khóa quyền.

alter table public.profiles drop constraint if exists profiles_app_role_check;
alter table public.profiles add constraint profiles_app_role_check
  check (app_role in ('engineer', 'approver', 'admin', 'superadmin'));

update public.profiles set app_role = 'superadmin' where app_role = 'admin';

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and app_role = 'superadmin'
  );
$$;

create or replace function public.has_duty(p_duty text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and (app_role = 'superadmin' or p_duty = any (coalesce(duties, '{}')))
  );
$$;

alter table public.pay_terms add column if not exists khoi text;
alter table public.pay_terms add column if not exists contract_type text;
alter table public.pay_terms add column if not exists probation_end date;
alter table public.pay_terms add column if not exists p1_base numeric not null default 0;
alter table public.pay_terms add column if not exists p2_meal numeric not null default 0;
alter table public.pay_terms add column if not exists p2_field_daily numeric not null default 0;
alter table public.pay_terms add column if not exists p2_phone numeric not null default 0;
alter table public.pay_terms add column if not exists p2_responsibility numeric not null default 0;
alter table public.pay_terms add column if not exists p3_target numeric not null default 0;
alter table public.pay_terms add column if not exists probation_salary numeric not null default 0;
alter table public.pay_terms add column if not exists daily_rate numeric not null default 0;
alter table public.pay_terms add column if not exists use_camp boolean not null default false;
alter table public.pay_terms add column if not exists bhxh_enabled boolean not null default false;
alter table public.pay_terms add column if not exists dependents integer not null default 0;
alter table public.pay_terms add column if not exists has_ck08 boolean not null default false;
alter table public.pay_terms add column if not exists ot_policy text;
alter table public.pay_terms add column if not exists ot_base text;

create table if not exists public.pay_setup (
  id text primary key default 'default',
  standard_days integer not null default 26,
  hours_per_day numeric not null default 8,
  morning_end text not null default '11:30',
  full_leave text not null default '16:30',
  late_absent text not null default '17:00',
  min_stay integer not null default 30,
  ot_policy text not null default 'STATUTORY',
  ot_base text not null default 'P1_ONLY',
  meal_cap numeric not null default 1200000,
  field_on_extra boolean not null default true,
  bhxh_worker numeric not null default 0.105,
  bhxh_company numeric not null default 0.215,
  bhxh_floor numeric not null default 5310000,
  self_deduct numeric not null default 15500000,
  dependent_deduct numeric not null default 6200000,
  probation_days integer not null default 60,
  office_saturday_half boolean not null default true,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.pay_setup (id) values ('default') on conflict (id) do nothing;

create table if not exists public.pay_holidays (
  holiday_on date primary key,
  title text not null default 'Ngày lễ'
);

create table if not exists public.staff_claims (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers (id) on delete cascade,
  work_date date not null,
  kind text not null check (kind in ('lam_them', 'sua_ngay')),
  project_id uuid,
  note text not null default '',
  time_from text,
  time_to text,
  hours numeric not null default 0,
  status text not null default 'cho' check (status in ('cho', 'nhan', 'khong')),
  review_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.comp_rest (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers (id) on delete cascade,
  rest_date date not null,
  sunday_date date not null,
  unique (worker_id, sunday_date)
);

create table if not exists public.pay_runs (
  period text primary key,
  step integer not null default 1,
  locked boolean not null default false,
  locked_by uuid,
  locked_at timestamptz,
  unlock_note text
);

create table if not exists public.pay_month_inputs (
  worker_id uuid not null references public.workers (id) on delete cascade,
  period text not null,
  paid_leave_days numeric not null default 0,
  field_days numeric,
  kpi_k numeric not null default 1,
  bonus numeric not null default 0,
  advance numeric not null default 0,
  deduction numeric not null default 0,
  note text,
  primary key (worker_id, period)
);

grant select, insert, update, delete on public.pay_setup, public.pay_holidays, public.staff_claims, public.comp_rest, public.pay_runs, public.pay_month_inputs to authenticated;

alter table public.pay_setup enable row level security;
alter table public.pay_holidays enable row level security;
alter table public.staff_claims enable row level security;
alter table public.comp_rest enable row level security;
alter table public.pay_runs enable row level security;
alter table public.pay_month_inputs enable row level security;

drop policy if exists pay_setup_read on public.pay_setup;
create policy pay_setup_read on public.pay_setup for select to authenticated using (true);
drop policy if exists pay_setup_write on public.pay_setup;
create policy pay_setup_write on public.pay_setup for all to authenticated
  using (public.is_admin() or public.has_duty('cai_dat_luong'))
  with check (public.is_admin() or public.has_duty('cai_dat_luong'));

drop policy if exists pay_holidays_read on public.pay_holidays;
create policy pay_holidays_read on public.pay_holidays for select to authenticated using (true);
drop policy if exists pay_holidays_write on public.pay_holidays;
create policy pay_holidays_write on public.pay_holidays for all to authenticated
  using (public.is_admin() or public.has_duty('cai_dat_luong'))
  with check (public.is_admin() or public.has_duty('cai_dat_luong'));

drop policy if exists staff_claims_own on public.staff_claims;
create policy staff_claims_own on public.staff_claims for select to authenticated
  using (
    public.is_admin() or public.has_duty('nhan_su') or public.has_duty('duyet_cong')
    or worker_id in (select id from public.workers where profile_id = auth.uid())
  );
drop policy if exists staff_claims_insert on public.staff_claims;
create policy staff_claims_insert on public.staff_claims for insert to authenticated
  with check (worker_id in (select id from public.workers where profile_id = auth.uid()) or public.is_admin() or public.has_duty('duyet_cong') or public.has_duty('nhan_su'));
drop policy if exists staff_claims_review on public.staff_claims;
create policy staff_claims_review on public.staff_claims for update to authenticated
  using (public.is_admin() or public.has_duty('nhan_su') or public.has_duty('duyet_cong'))
  with check (public.is_admin() or public.has_duty('nhan_su') or public.has_duty('duyet_cong'));

drop policy if exists comp_rest_all on public.comp_rest;
create policy comp_rest_all on public.comp_rest for all to authenticated
  using (public.is_admin() or public.has_duty('nhan_su') or public.has_duty('duyet_cong'))
  with check (public.is_admin() or public.has_duty('nhan_su') or public.has_duty('duyet_cong'));

drop policy if exists pay_runs_read on public.pay_runs;
create policy pay_runs_read on public.pay_runs for select to authenticated
  using (public.is_admin() or public.has_duty('nhan_su') or public.has_duty('tinh_luong') or public.has_duty('chot_luong') or public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'));
drop policy if exists pay_runs_write on public.pay_runs;
create policy pay_runs_write on public.pay_runs for all to authenticated
  using (public.is_admin() or public.has_duty('tinh_luong') or public.has_duty('chot_luong'))
  with check (public.is_admin() or public.has_duty('tinh_luong') or public.has_duty('chot_luong'));

drop policy if exists pay_month_inputs_all on public.pay_month_inputs;
create policy pay_month_inputs_all on public.pay_month_inputs for all to authenticated
  using (public.is_admin() or public.has_duty('nhan_su') or public.has_duty('tinh_luong') or public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'))
  with check (public.is_admin() or public.has_duty('tinh_luong') or public.has_duty('nhan_su') or public.has_duty('ke_toan_truong'));

create table if not exists public.pay_term_history (
  worker_id uuid not null references public.workers (id) on delete cascade,
  effective_on date not null,
  pay_kind text,
  base_pay numeric,
  standard_days integer,
  khoi text,
  contract_type text,
  probation_end date,
  p1_base numeric,
  p2_meal numeric,
  p2_field_daily numeric,
  p2_phone numeric,
  p2_responsibility numeric,
  p3_target numeric,
  probation_salary numeric,
  daily_rate numeric,
  use_camp boolean,
  bhxh_enabled boolean,
  dependents integer,
  has_ck08 boolean,
  ot_policy text,
  ot_base text,
  primary key (worker_id, effective_on)
);

grant select, insert, update, delete on public.pay_term_history to authenticated;
alter table public.pay_term_history enable row level security;
drop policy if exists pay_term_history_read on public.pay_term_history;
create policy pay_term_history_read on public.pay_term_history for select to authenticated
  using (public.is_admin() or public.has_duty('nhan_su') or public.has_duty('tinh_luong') or public.has_duty('chot_luong') or public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'));
drop policy if exists pay_term_history_write on public.pay_term_history;
create policy pay_term_history_write on public.pay_term_history for all to authenticated
  using (public.is_admin() or public.has_duty('nhan_su') or public.has_duty('ke_toan_truong'))
  with check (public.is_admin() or public.has_duty('nhan_su') or public.has_duty('ke_toan_truong'));
