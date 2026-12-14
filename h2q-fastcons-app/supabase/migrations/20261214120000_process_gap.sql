-- Schedule dates, acceptance acts, and payment certificates.
-- Approvers may write an acceptance act; only admins write payment certificates.

alter table public.tasks
  add column if not exists planned_start date,
  add column if not exists planned_end date,
  add column if not exists actual_start date,
  add column if not exists actual_end date;

alter table public.diaries
  add column if not exists incident_note text,
  add column if not exists remedy_note text;

create table if not exists public.acceptance_acts (
  id uuid primary key default gen_random_uuid(),
  measurement_id uuid not null unique references public.measurements (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  requested_at timestamptz not null,
  decided_at timestamptz not null,
  result text not null check (result in ('chap_nhan', 'khong_chap_nhan')),
  conclusion text not null,
  repair_request text,
  next_work_allowed boolean not null default false,
  signer_contractor text not null default '',
  signer_supervisor text not null default '',
  signer_subcontractor text,
  place_text text not null default '',
  within_24h boolean not null default false,
  created_at timestamptz not null default now()
);

create sequence if not exists public.payment_cert_seq;

create table if not exists public.payment_certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default (
    'TT-' || lpad(nextval('public.payment_cert_seq')::text, 5, '0')
  ),
  project_id uuid not null references public.projects (id) on delete cascade,
  period_from date not null,
  period_to date not null,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'confirmed')),
  party text not null default 'chu_dau_tu' check (party in ('chu_dau_tu', 'thau_phu')),
  work_order_id uuid references public.work_orders (id) on delete restrict,
  retention_percent numeric not null default 0,
  gross numeric not null default 0,
  retention_amount numeric not null default 0,
  net numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_lines (
  id uuid primary key default gen_random_uuid(),
  certificate_id uuid not null references public.payment_certificates (id) on delete cascade,
  measurement_id uuid references public.measurements (id) on delete restrict,
  scope_change_id uuid references public.scope_changes (id) on delete restrict,
  source text not null check (source in ('nghiem_thu', 'phat_sinh')),
  description text not null default '',
  qty numeric not null default 0,
  rate numeric not null default 0,
  amount numeric not null default 0,
  check (
    (measurement_id is not null and scope_change_id is null and source = 'nghiem_thu')
    or (measurement_id is null and scope_change_id is not null and source = 'phat_sinh')
  )
);

create unique index if not exists payment_lines_measurement_id_key
  on public.payment_lines (measurement_id) where measurement_id is not null;
create unique index if not exists payment_lines_scope_change_id_key
  on public.payment_lines (scope_change_id) where scope_change_id is not null;

grant select, insert on public.acceptance_acts to authenticated;
grant select, insert, update on public.payment_certificates, public.payment_lines to authenticated;
grant usage, select on sequence public.payment_cert_seq to authenticated;

alter table public.acceptance_acts enable row level security;
alter table public.payment_certificates enable row level security;
alter table public.payment_lines enable row level security;

drop policy if exists acceptance_select on public.acceptance_acts;
create policy acceptance_select on public.acceptance_acts
  for select to authenticated using (public.is_project_member(project_id));
drop policy if exists acceptance_insert on public.acceptance_acts;
create policy acceptance_insert on public.acceptance_acts
  for insert to authenticated with check (
    public.is_admin()
    or exists (
      select 1 from public.project_members m
      where m.project_id = acceptance_acts.project_id
        and m.user_id = auth.uid()
        and m.member_role in ('approver', 'admin')
    )
  );

drop policy if exists payment_cert_select on public.payment_certificates;
create policy payment_cert_select on public.payment_certificates
  for select to authenticated using (public.is_project_member(project_id));
drop policy if exists payment_cert_write on public.payment_certificates;
create policy payment_cert_write on public.payment_certificates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists payment_line_select on public.payment_lines;
create policy payment_line_select on public.payment_lines
  for select to authenticated using (
    exists (
      select 1 from public.payment_certificates c
      where c.id = payment_lines.certificate_id and public.is_project_member(c.project_id)
    )
  );
drop policy if exists payment_line_write on public.payment_lines;
create policy payment_line_write on public.payment_lines
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
