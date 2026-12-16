-- Cơ sở dữ liệu H2Q Cons, gộp từ các file migration cũ.
-- Chạy một lần trên project Supabase mới, trước ba file sổ cái, thiết bị và lương.
-- Cơ sở đã chạy các file cũ thì không chạy lại file này.

-- 20261102120000_measurements_sync.sql
-- H2Q FastCons — offline buffer + realtime progress (Supabase / Postgres)
-- Apply via: supabase db push  OR  SQL editor in Dashboard

create extension if not exists "pgcrypto";

-- Queue: field reports waiting to be pushed into Frappe Measurement Book
create table if not exists public.measurements_sync (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  project_id text not null,
  task_id text not null,
  quantity numeric not null,
  image_urls jsonb not null default '[]'::jsonb,
  work_order text,
  boq_item text,
  description text,
  remarks text,
  report_date date,
  frappe_user text,
  client_request_id text unique,
  status text not null default 'pending'
    check (status in ('pending', 'syncing', 'synced', 'failed')),
  frappe_measurement_book text,
  last_error text,
  synced_at timestamptz
);

create index if not exists measurements_sync_status_idx
  on public.measurements_sync (status, created_at);

create index if not exists measurements_sync_project_idx
  on public.measurements_sync (project_id);

-- Denormalized progress for Dashboard Realtime
create table if not exists public.project_progress (
  project_id text primary key,
  project_name text,
  pending_count int not null default 0,
  synced_count int not null default 0,
  failed_count int not null default 0,
  last_quantity numeric,
  last_task_id text,
  last_measurement_book text,
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists measurements_sync_set_updated_at on public.measurements_sync;
create trigger measurements_sync_set_updated_at
  before update on public.measurements_sync
  for each row execute function public.set_updated_at();

create or replace function public.refresh_project_progress()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pid text;
begin
  pid := coalesce(new.project_id, old.project_id);
  insert into public.project_progress as pp (
    project_id,
    pending_count,
    synced_count,
    failed_count,
    last_quantity,
    last_task_id,
    last_measurement_book,
    updated_at
  )
  select
    pid,
    count(*) filter (where status = 'pending')::int,
    count(*) filter (where status = 'synced')::int,
    count(*) filter (where status = 'failed')::int,
    (
      select quantity from public.measurements_sync m2
      where m2.project_id = pid
      order by m2.updated_at desc
      limit 1
    ),
    (
      select task_id from public.measurements_sync m3
      where m3.project_id = pid
      order by m3.updated_at desc
      limit 1
    ),
    (
      select frappe_measurement_book from public.measurements_sync m4
      where m4.project_id = pid and m4.frappe_measurement_book is not null
      order by m4.synced_at desc nulls last
      limit 1
    ),
    now()
  on conflict (project_id) do update set
    pending_count = excluded.pending_count,
    synced_count = excluded.synced_count,
    failed_count = excluded.failed_count,
    last_quantity = excluded.last_quantity,
    last_task_id = excluded.last_task_id,
    last_measurement_book = excluded.last_measurement_book,
    updated_at = now();
  return coalesce(new, old);
end;
$$;

drop trigger if exists measurements_sync_refresh_progress on public.measurements_sync;
create trigger measurements_sync_refresh_progress
  after insert or update or delete on public.measurements_sync
  for each row execute function public.refresh_project_progress();

alter table public.measurements_sync enable row level security;
alter table public.project_progress enable row level security;

-- Anon/authenticated clients may insert pending rows (PWA offline buffer).
-- Reads limited to same frappe_user when provided; service_role bypasses RLS.
drop policy if exists "measurements_sync_insert" on public.measurements_sync;
create policy "measurements_sync_insert"
  on public.measurements_sync for insert
  to anon, authenticated
  with check (status = 'pending');

drop policy if exists "measurements_sync_select" on public.measurements_sync;
create policy "measurements_sync_select"
  on public.measurements_sync for select
  to anon, authenticated
  using (true);

drop policy if exists "measurements_sync_update_own_pending" on public.measurements_sync;
create policy "measurements_sync_update_own_pending"
  on public.measurements_sync for update
  to anon, authenticated
  using (status in ('pending', 'failed'))
  with check (status in ('pending', 'failed', 'syncing'));

drop policy if exists "project_progress_select" on public.project_progress;
create policy "project_progress_select"
  on public.project_progress for select
  to anon, authenticated
  using (true);

-- Realtime (ignore if already members of the publication)
do $$
begin
  begin
    alter publication supabase_realtime add table public.project_progress;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.measurements_sync;
  exception when duplicate_object then null;
  end;
end $$;

-- 20261102140000_measurements_sync_align_buildsuite.sql
-- Align measurements_sync with BuildSuite Measurement Book (+ Entry) fields.
-- Source of truth (repo): buildsuite_core/.../measurement_book.json
-- Path apps/buildsuite/.../measurement_book.json was NOT present in this workspace.
--
-- Parent MB reqd: work_order (Link), project (Link), date (Date)
-- Child Entry reqd: description (Small Text)
-- Child qty/uom: quantity (Float), uom (Link/UOM) — not reqd in JSON but used by field PWA
-- Task / billed_amount: NOT on MB DocType; kept here for H2Q offline buffer + Frappe mapping via API

create extension if not exists "pgcrypto";

drop trigger if exists measurements_sync_refresh_progress on public.measurements_sync;
drop trigger if exists measurements_sync_set_updated_at on public.measurements_sync;

drop table if exists public.measurements_sync cascade;

create table public.measurements_sync (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- ===== Measurement Book (parent) — BuildSuite =====
  -- Link/Data → text (Frappe name/id)
  work_order text not null,                 -- Link Subcontractor Work Order (reqd)
  project text not null,                    -- Link Project (reqd)
  measurement_date date not null default current_date,  -- Date (reqd)
  measured_by text,                         -- Link User
  company text,                             -- Link Company (read_only on MB; optional buffer)
  remarks text,                             -- Small Text
  status text not null default 'Draft',     -- mirrors MB Draft/Certified intent before sync

  -- ===== H2Q WBS (not a MB field; required by field API) =====
  task text not null,                       -- Link Task (ERPNext)

  -- ===== Measurement Book Entry (child) — BuildSuite =====
  description text not null,                -- Small Text (reqd on Entry)
  work_order_line text,                     -- Data
  cost_code_type text,                      -- Select Group/Item
  cost_code_group text,                     -- Data
  cost_code_item text,                      -- Data
  cost_code_label text,                     -- Data
  uom text,                                 -- Link UOM → text name
  nos double precision default 1,           -- Float
  length double precision,                  -- Float
  breadth double precision,                 -- Float
  depth double precision default 1,         -- Float
  quantity double precision not null,       -- Float (field qty)
  is_deduction boolean not null default false, -- Check

  -- ===== Commercial buffer (not on MB JSON; used for sync/UI) =====
  rate numeric(18, 6),                      -- Currency-like
  billed_amount numeric(18, 6),             -- rate * quantity (or explicit)

  -- ===== Media / sync flags (requested) =====
  image_url text,                           -- primary R2 URL
  image_urls jsonb not null default '[]'::jsonb,
  is_synced_to_frappe boolean not null default false,

  -- ===== Sync bookkeeping =====
  boq_item text,
  frappe_user text,
  client_request_id text unique,
  sync_status text not null default 'pending'
    check (sync_status in ('pending', 'syncing', 'synced', 'failed')),
  frappe_measurement_book text,
  last_error text,
  synced_at timestamptz,

  constraint measurements_sync_quantity_nonzero check (quantity <> 0)
);

create index measurements_sync_sync_status_idx
  on public.measurements_sync (sync_status, created_at);
create index measurements_sync_project_idx
  on public.measurements_sync (project);
create index measurements_sync_is_synced_idx
  on public.measurements_sync (is_synced_to_frappe);

-- Keep project_progress; recreate trigger against new column names
create table if not exists public.project_progress (
  project_id text primary key,
  project_name text,
  pending_count int not null default 0,
  synced_count int not null default 0,
  failed_count int not null default 0,
  last_quantity numeric,
  last_task_id text,
  last_measurement_book text,
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger measurements_sync_set_updated_at
  before update on public.measurements_sync
  for each row execute function public.set_updated_at();

create or replace function public.refresh_project_progress()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pid text;
begin
  pid := coalesce(new.project, old.project);
  insert into public.project_progress as pp (
    project_id, pending_count, synced_count, failed_count,
    last_quantity, last_task_id, last_measurement_book, updated_at
  )
  select
    pid,
    count(*) filter (where sync_status = 'pending' or is_synced_to_frappe = false)::int,
    count(*) filter (where sync_status = 'synced' or is_synced_to_frappe = true)::int,
    count(*) filter (where sync_status = 'failed')::int,
    (select quantity from public.measurements_sync m2 where m2.project = pid order by m2.updated_at desc limit 1),
    (select task from public.measurements_sync m3 where m3.project = pid order by m3.updated_at desc limit 1),
    (select frappe_measurement_book from public.measurements_sync m4
      where m4.project = pid and m4.frappe_measurement_book is not null
      order by m4.synced_at desc nulls last limit 1),
    now()
  on conflict (project_id) do update set
    pending_count = excluded.pending_count,
    synced_count = excluded.synced_count,
    failed_count = excluded.failed_count,
    last_quantity = excluded.last_quantity,
    last_task_id = excluded.last_task_id,
    last_measurement_book = excluded.last_measurement_book,
    updated_at = now();
  return coalesce(new, old);
end;
$$;

create trigger measurements_sync_refresh_progress
  after insert or update or delete on public.measurements_sync
  for each row execute function public.refresh_project_progress();

alter table public.measurements_sync enable row level security;
alter table public.project_progress enable row level security;

drop policy if exists "measurements_sync_insert" on public.measurements_sync;
create policy "measurements_sync_insert"
  on public.measurements_sync for insert
  to anon, authenticated
  with check (is_synced_to_frappe = false and sync_status = 'pending');

drop policy if exists "measurements_sync_select" on public.measurements_sync;
create policy "measurements_sync_select"
  on public.measurements_sync for select
  to anon, authenticated
  using (true);

drop policy if exists "measurements_sync_update_own_pending" on public.measurements_sync;
create policy "measurements_sync_update_own_pending"
  on public.measurements_sync for update
  to anon, authenticated
  using (sync_status in ('pending', 'failed'))
  with check (sync_status in ('pending', 'failed', 'syncing'));

drop policy if exists "project_progress_select" on public.project_progress;
create policy "project_progress_select"
  on public.project_progress for select
  to anon, authenticated
  using (true);

do $$
begin
  begin
    alter publication supabase_realtime add table public.project_progress;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.measurements_sync;
  exception when duplicate_object then null;
  end;
end $$;

-- 20261102150000_h2q_phase2_gps_approval.sql
-- Giai đoạn 3 (extend): align offline buffer with H2Q Phase-2 custom fields
-- GPS / approval / rate on Measurement Book path

alter table public.measurements_sync
  add column if not exists gps_lat double precision,
  add column if not exists gps_lng double precision,
  add column if not exists gps_accuracy double precision,
  add column if not exists approval_status text default 'Draft',
  add column if not exists auto_request_approval boolean not null default false,
  add column if not exists boq_over_limit boolean not null default false;

comment on column public.measurements_sync.gps_lat is 'H2Q custom_h2q_gps_lat';
comment on column public.measurements_sync.gps_lng is 'H2Q custom_h2q_gps_lng';
comment on column public.measurements_sync.gps_accuracy is 'H2Q custom_h2q_gps_accuracy meters';
comment on column public.measurements_sync.approval_status is 'H2Q custom_h2q_approval_status mirror';

-- Frappe → Supabase mirror uses service_role key (bypasses RLS). No new anon policy.

-- 20261103120000_measurements_entry_kind.sql
-- P0: loại phiếu khối lượng trên buffer offline.
-- Giá trị: thuc_hien | nghiem_thu. Flush đọc cột này khi gọi submit_measurement.

alter table public.measurements_sync
  add column if not exists entry_kind text not null default 'thuc_hien';

comment on column public.measurements_sync.entry_kind is 'H2Q custom_h2q_entry_kind: thuc_hien | nghiem_thu';

-- 20261103180000_standalone_app.sql
-- H2Q FastCons without Frappe.
-- On a new Supabase project, run this file alone in the SQL editor.
-- It is the system of record: users, projects, quantity slips, diaries, approvals.

create extension if not exists pgcrypto;

create sequence if not exists public.measurement_slip_seq;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  app_role text not null default 'engineer' check (app_role in ('engineer', 'approver', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  status text not null default 'Open',
  company text,
  customer text,
  expected_start_date date,
  expected_end_date date,
  geofence jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  member_role text not null default 'engineer' check (member_role in ('engineer', 'approver', 'admin')),
  primary key (project_id, user_id)
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  code text not null,
  subject text not null,
  parent_id uuid references public.tasks (id) on delete set null,
  is_group boolean not null default false,
  status text not null default 'Open',
  unique (project_id, code)
);

create table if not exists public.boq_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  code text not null,
  description text not null default '',
  unit text,
  planned_qty numeric not null default 0,
  rate numeric not null default 0,
  unique (project_id, code)
);

create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  enable_measurement_book int not null default 1,
  enable_site_diary int not null default 1,
  enable_client_ra_billing int not null default 0,
  enable_offline_sync int not null default 1,
  dashboard_progress_source text not null default 'BOQ Qty',
  ui_profile text not null default 'Field Gloves',
  allow_mobile_revise_rejected int not null default 1,
  boq_over_limit_policy text not null default 'Warn',
  auto_request_approval_default int not null default 1,
  gps_required int not null default 0,
  geofence_enforcement text not null default 'Off',
  min_photos_on_submit int not null default 0,
  min_photos_on_approve int not null default 0,
  sync_retry_max int not null default 5,
  pending_ttl_hours int not null default 72,
  telegram_enabled int not null default 0,
  approval_chain_length int not null default 1
);

insert into public.app_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.measurements (
  id uuid primary key default gen_random_uuid(),
  slip_code text not null unique default (
    'PS-' || lpad(nextval('public.measurement_slip_seq')::text, 5, '0')
  ),
  project_id uuid not null references public.projects (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  boq_item_id uuid references public.boq_items (id) on delete set null,
  created_by uuid not null references auth.users (id) on delete restrict,
  measurement_date date not null default current_date,
  quantity numeric not null,
  entry_kind text not null default 'thuc_hien' check (entry_kind in ('thuc_hien', 'nghiem_thu')),
  description text,
  remarks text,
  uom text,
  rate numeric,
  billed_amount numeric,
  work_order text,
  image_urls text[] not null default '{}',
  gps_lat numeric,
  gps_lng numeric,
  gps_accuracy numeric,
  geofence_outside boolean not null default false,
  over_limit boolean not null default false,
  approval_status text not null default 'Draft'
    check (approval_status in ('Draft', 'Pending Approval', 'Approved', 'Rejected')),
  approval_level int not null default 0,
  certified boolean not null default false,
  reject_reason text,
  client_request_id text unique,
  approved_by uuid references auth.users (id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists measurements_project_status_idx
  on public.measurements (project_id, approval_status);

create table if not exists public.diaries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete restrict,
  diary_date date not null,
  weather text,
  site_condition text,
  safety_status text,
  work_note text,
  task_id uuid references public.tasks (id) on delete set null,
  quantity numeric,
  labour_count int,
  equipment_note text,
  image_urls text[] not null default '{}',
  gps_lat numeric,
  gps_lng numeric,
  gps_accuracy numeric,
  geofence_outside boolean not null default false,
  client_request_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists diaries_project_date_idx
  on public.diaries (project_id, diary_date);

create table if not exists public.project_progress (
  project_id text primary key,
  project_name text,
  pending_count int not null default 0,
  synced_count int not null default 0,
  failed_count int not null default 0,
  last_quantity numeric,
  last_task_id text,
  last_measurement_book text,
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists measurements_set_updated_at on public.measurements;
create trigger measurements_set_updated_at
  before update on public.measurements
  for each row execute function public.set_updated_at();

drop trigger if exists diaries_set_updated_at on public.diaries;
create trigger diaries_set_updated_at
  before update on public.diaries
  for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and app_role = 'admin'
  );
$$;

create or replace function public.is_project_member(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or exists (
    select 1 from public.project_members
    where project_id = p_project and user_id = auth.uid()
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned text;
begin
  if exists (select 1 from public.profiles) then
    assigned := 'engineer';
  else
    assigned := 'admin';
  end if;
  insert into public.profiles (id, email, full_name, app_role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'user'), '@', 1)),
    assigned
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.refresh_slip_progress()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pid uuid;
  pcode text;
  pname text;
begin
  pid := coalesce(new.project_id, old.project_id);
  select code, name into pcode, pname from public.projects where id = pid;
  if pcode is null then
    return null;
  end if;

  insert into public.project_progress as pp (
    project_id,
    project_name,
    pending_count,
    synced_count,
    failed_count,
    last_quantity,
    last_task_id,
    last_measurement_book,
    updated_at
  )
  values (
    pcode,
    pname,
    (select count(*) from public.measurements m where m.project_id = pid and m.approval_status = 'Pending Approval'),
    (select count(*) from public.measurements m where m.project_id = pid and m.approval_status = 'Approved'),
    (select count(*) from public.measurements m where m.project_id = pid and m.approval_status = 'Rejected'),
    (select m2.quantity from public.measurements m2 where m2.project_id = pid order by m2.created_at desc limit 1),
    (select t.code from public.measurements m2 left join public.tasks t on t.id = m2.task_id where m2.project_id = pid order by m2.created_at desc limit 1),
    (select m2.slip_code from public.measurements m2 where m2.project_id = pid order by m2.created_at desc limit 1),
    now()
  )
  on conflict (project_id) do update set
    project_name = excluded.project_name,
    pending_count = excluded.pending_count,
    synced_count = excluded.synced_count,
    failed_count = excluded.failed_count,
    last_quantity = excluded.last_quantity,
    last_task_id = excluded.last_task_id,
    last_measurement_book = excluded.last_measurement_book,
    updated_at = excluded.updated_at;

  return null;
end;
$$;

drop trigger if exists measurements_refresh_progress on public.measurements;
create trigger measurements_refresh_progress
  after insert or update or delete on public.measurements
  for each row execute function public.refresh_slip_progress();

create or replace function public.decide_measurement(
  p_id uuid,
  p_action text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.measurements%rowtype;
  actor uuid := auth.uid();
  can_decide boolean := false;
  chain int := 1;
  next_level int;
  final_step boolean;
begin
  if actor is null then
    raise exception 'Phiên đăng nhập đã hết.';
  end if;

  select * into rec from public.measurements where id = p_id;
  if not found then
    raise exception 'Không tìm thấy phiếu.';
  end if;
  if rec.approval_status <> 'Pending Approval' then
    raise exception 'Phiếu không ở hàng chờ duyệt.';
  end if;

  select public.is_admin() or exists (
    select 1 from public.project_members m
    where m.project_id = rec.project_id
      and m.user_id = actor
      and m.member_role in ('approver', 'admin')
  ) into can_decide;

  if not can_decide then
    raise exception 'Bạn không có quyền duyệt phiếu này.';
  end if;

  select greatest(coalesce(approval_chain_length, 1), 1)
    into chain
  from public.app_settings
  where id = 1;
  if chain is null or chain < 1 then
    chain := 1;
  end if;

  if p_action = 'reject' then
    if coalesce(btrim(p_reason), '') = '' then
      raise exception 'Cần lý do từ chối.';
    end if;
    update public.measurements
      set approval_status = 'Rejected',
          reject_reason = btrim(p_reason),
          approved_by = actor,
          approved_at = now(),
          approval_level = 0,
          certified = false
      where id = p_id
      returning * into rec;
  elsif p_action = 'approve' then
    next_level := rec.approval_level + 1;
    final_step := next_level >= chain;
    if not final_step then
      update public.measurements
        set approval_level = next_level
        where id = p_id
        returning * into rec;
    else
      update public.measurements
        set approval_status = 'Approved',
            approval_level = next_level,
            certified = (rec.entry_kind = 'nghiem_thu'),
            approved_by = actor,
            approved_at = now()
        where id = p_id
        returning * into rec;
    end if;
  else
    raise exception 'Thao tác duyệt không hợp lệ.';
  end if;

  return jsonb_build_object(
    'measurement_book', rec.slip_code,
    'approval_status', rec.approval_status,
    'approval_level', rec.approval_level,
    'approval_levels', chain,
    'awaiting_next_level', case when rec.approval_status = 'Pending Approval' then 1 else 0 end,
    'certified', case when rec.certified then 1 else 0 end,
    'entry_kind', rec.entry_kind,
    'ledger', case when rec.entry_kind = 'nghiem_thu' then 'accepted' else 'executed' end,
    'project', rec.project_id,
    'measured_total', rec.quantity
  );
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.refresh_slip_progress() from public, anon, authenticated;
revoke all on function public.decide_measurement(uuid, text, text) from public, anon;
grant execute on function public.decide_measurement(uuid, text, text) to authenticated;
grant usage, select on sequence public.measurement_slip_seq to authenticated;

grant select on public.profiles, public.projects, public.project_members, public.tasks,
  public.boq_items, public.app_settings, public.measurements, public.diaries, public.project_progress
  to authenticated;
grant insert on public.projects, public.project_members, public.tasks, public.boq_items,
  public.measurements, public.diaries to authenticated;
grant update on public.projects, public.app_settings, public.diaries, public.profiles, public.project_members,
  public.tasks, public.boq_items to authenticated;
grant delete on public.project_members, public.tasks, public.boq_items to authenticated;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.tasks enable row level security;
alter table public.boq_items enable row level security;
alter table public.app_settings enable row level security;
alter table public.measurements enable row level security;
alter table public.diaries enable row level security;
alter table public.project_progress enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or public.is_admin()
    or exists (
      select 1
      from public.project_members mine
      join public.project_members theirs on theirs.project_id = mine.project_id
      where mine.user_id = auth.uid() and theirs.user_id = profiles.id
    )
  );

drop policy if exists projects_select on public.projects;
create policy projects_select on public.projects
  for select to authenticated
  using (public.is_project_member(id));

drop policy if exists projects_insert on public.projects;
create policy projects_insert on public.projects
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists projects_update on public.projects;
create policy projects_update on public.projects
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists members_select on public.project_members;
create policy members_select on public.project_members
  for select to authenticated
  using (public.is_admin() or public.is_project_member(project_id));

drop policy if exists members_write on public.project_members;
create policy members_write on public.project_members
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists members_update on public.project_members;
create policy members_update on public.project_members
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists members_delete on public.project_members;
create policy members_delete on public.project_members
  for delete to authenticated
  using (public.is_admin());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists tasks_select on public.tasks;
create policy tasks_select on public.tasks
  for select to authenticated
  using (public.is_project_member(project_id));

drop policy if exists tasks_write on public.tasks;
create policy tasks_write on public.tasks
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists boq_select on public.boq_items;
create policy boq_select on public.boq_items
  for select to authenticated
  using (public.is_project_member(project_id));

drop policy if exists boq_write on public.boq_items;
create policy boq_write on public.boq_items
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists tasks_update on public.tasks;
create policy tasks_update on public.tasks
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists tasks_delete on public.tasks;
create policy tasks_delete on public.tasks
  for delete to authenticated
  using (public.is_admin());

drop policy if exists boq_update on public.boq_items;
create policy boq_update on public.boq_items
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists boq_delete on public.boq_items;
create policy boq_delete on public.boq_items
  for delete to authenticated
  using (public.is_admin());

drop policy if exists settings_select on public.app_settings;
create policy settings_select on public.app_settings
  for select to authenticated
  using (true);

drop policy if exists settings_update on public.app_settings;
create policy settings_update on public.app_settings
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists measurements_select on public.measurements;
create policy measurements_select on public.measurements
  for select to authenticated
  using (public.is_project_member(project_id));

drop policy if exists measurements_insert on public.measurements;
create policy measurements_insert on public.measurements
  for insert to authenticated
  with check (created_by = auth.uid() and public.is_project_member(project_id));

drop policy if exists diaries_select on public.diaries;
create policy diaries_select on public.diaries
  for select to authenticated
  using (public.is_project_member(project_id));

drop policy if exists diaries_insert on public.diaries;
create policy diaries_insert on public.diaries
  for insert to authenticated
  with check (created_by = auth.uid() and public.is_project_member(project_id));

drop policy if exists diaries_update on public.diaries;
create policy diaries_update on public.diaries
  for update to authenticated
  using (created_by = auth.uid() and public.is_project_member(project_id))
  with check (created_by = auth.uid() and public.is_project_member(project_id));

drop policy if exists "project_progress_select" on public.project_progress;
drop policy if exists project_progress_member_select on public.project_progress;
create policy project_progress_member_select on public.project_progress
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.projects p
      join public.project_members m on m.project_id = p.id
      where p.code = project_progress.project_id and m.user_id = auth.uid()
    )
  );

insert into storage.buckets (id, name, public)
values ('site-photos', 'site-photos', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists site_photos_read on storage.objects;
create policy site_photos_read on storage.objects
  for select to public
  using (bucket_id = 'site-photos');

drop policy if exists site_photos_insert on storage.objects;
create policy site_photos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'site-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

do $$
begin
  begin
    alter publication supabase_realtime add table public.project_progress;
  exception when duplicate_object then null;
  end;
end $$;

-- 20261103220000_admin_user_management.sql
-- Run this if 20261103180000_standalone_app.sql was already applied.
-- Lets an admin update people and assign them to projects from the app.

grant update on public.profiles, public.project_members to authenticated;
grant delete on public.project_members to authenticated;

drop policy if exists members_update on public.project_members;
create policy members_update on public.project_members
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists members_delete on public.project_members;
create policy members_delete on public.project_members
  for delete to authenticated
  using (public.is_admin());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 20261103223000_manage_catalog.sql
-- Cho admin sửa và xóa hạng mục, công việc khối lượng.
grant update on public.tasks, public.boq_items to authenticated;
grant delete on public.tasks, public.boq_items to authenticated;

drop policy if exists tasks_update on public.tasks;
create policy tasks_update on public.tasks
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists tasks_delete on public.tasks;
create policy tasks_delete on public.tasks
  for delete to authenticated
  using (public.is_admin());

drop policy if exists boq_update on public.boq_items;
create policy boq_update on public.boq_items
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists boq_delete on public.boq_items;
create policy boq_delete on public.boq_items
  for delete to authenticated
  using (public.is_admin());

-- 20261103233000_buildsuite_registers.sql
-- BuildSuite registers used by the office desk: BOQ revision, work package,
-- subcontractor work order, and scope change. Field slips stay in measurements.

create table if not exists public.boq_headers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  code text not null,
  title text not null,
  revision int not null default 0,
  status text not null default 'Draft'
    check (status in ('Draft', 'Submitted', 'Approved', 'Superseded')),
  note text,
  created_at timestamptz not null default now(),
  unique (project_id, code, revision)
);

create table if not exists public.work_packages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  code text not null,
  name text not null,
  budget numeric not null default 0,
  created_at timestamptz not null default now(),
  unique (project_id, code)
);

alter table public.boq_items add column if not exists boq_id uuid references public.boq_headers (id) on delete set null;
alter table public.boq_items add column if not exists work_package_id uuid references public.work_packages (id) on delete set null;

create table if not exists public.subcontractors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tax_code text,
  phone text,
  created_at timestamptz not null default now()
);

create table if not exists public.work_orders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  subcontractor_id uuid not null references public.subcontractors (id) on delete restrict,
  code text not null,
  title text not null,
  retention_percent numeric not null default 0,
  status text not null default 'Draft' check (status in ('Draft', 'Active', 'Closed')),
  created_at timestamptz not null default now(),
  unique (project_id, code)
);

create table if not exists public.work_order_lines (
  id uuid primary key default gen_random_uuid(),
  work_order_id uuid not null references public.work_orders (id) on delete cascade,
  boq_item_id uuid references public.boq_items (id) on delete set null,
  description text not null,
  unit text,
  qty numeric not null default 0,
  rate numeric not null default 0
);

create table if not exists public.scope_changes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  code text not null,
  title text not null,
  reason text,
  amount numeric not null default 0,
  status text not null default 'Draft'
    check (status in ('Draft', 'Submitted', 'Approved', 'Rejected')),
  created_at timestamptz not null default now(),
  unique (project_id, code)
);

grant select, insert, update, delete on public.boq_headers, public.work_packages, public.subcontractors,
  public.work_orders, public.work_order_lines, public.scope_changes to authenticated;

alter table public.boq_headers enable row level security;
alter table public.work_packages enable row level security;
alter table public.subcontractors enable row level security;
alter table public.work_orders enable row level security;
alter table public.work_order_lines enable row level security;
alter table public.scope_changes enable row level security;

drop policy if exists boq_headers_select on public.boq_headers;
create policy boq_headers_select on public.boq_headers
  for select to authenticated using (public.is_project_member(project_id));
drop policy if exists boq_headers_write on public.boq_headers;
create policy boq_headers_write on public.boq_headers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists packages_select on public.work_packages;
create policy packages_select on public.work_packages
  for select to authenticated using (public.is_project_member(project_id));
drop policy if exists packages_write on public.work_packages;
create policy packages_write on public.work_packages
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists subs_select on public.subcontractors;
create policy subs_select on public.subcontractors for select to authenticated using (true);
drop policy if exists subs_write on public.subcontractors;
create policy subs_write on public.subcontractors
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists orders_select on public.work_orders;
create policy orders_select on public.work_orders
  for select to authenticated using (public.is_project_member(project_id));
drop policy if exists orders_write on public.work_orders;
create policy orders_write on public.work_orders
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists order_lines_select on public.work_order_lines;
create policy order_lines_select on public.work_order_lines
  for select to authenticated using (
    exists (
      select 1 from public.work_orders o
      where o.id = work_order_lines.work_order_id and public.is_project_member(o.project_id)
    )
  );
drop policy if exists order_lines_write on public.work_order_lines;
create policy order_lines_write on public.work_order_lines
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists changes_select on public.scope_changes;
create policy changes_select on public.scope_changes
  for select to authenticated using (public.is_project_member(project_id));
drop policy if exists changes_write on public.scope_changes;
create policy changes_write on public.scope_changes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 20261103240000_materials_quotes_audit.sql
-- Suppliers, material prices, material control, quotations, and an audit trail.

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tax_code text,
  phone text,
  trade text,
  created_at timestamptz not null default now()
);

create table if not exists public.material_prices (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid references public.suppliers (id) on delete set null,
  name text not null,
  unit text,
  price numeric not null default 0,
  effective_on date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.material_uses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  material_price_id uuid not null references public.material_prices (id) on delete cascade,
  planned_qty numeric not null default 0,
  used_qty numeric not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.quotations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  supplier_id uuid references public.suppliers (id) on delete set null,
  code text not null,
  title text not null,
  amount numeric not null default 0,
  status text not null default 'Draft' check (status in ('Draft', 'Sent', 'Accepted', 'Rejected')),
  score int check (score between 1 and 5),
  review text,
  created_at timestamptz not null default now(),
  unique (project_id, code)
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  summary text not null,
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on public.suppliers, public.material_prices, public.material_uses, public.quotations to authenticated;
grant select on public.audit_log to authenticated;

alter table public.suppliers enable row level security;
alter table public.material_prices enable row level security;
alter table public.material_uses enable row level security;
alter table public.quotations enable row level security;
alter table public.audit_log enable row level security;

drop policy if exists suppliers_read on public.suppliers;
create policy suppliers_read on public.suppliers for select to authenticated using (true);
drop policy if exists suppliers_write on public.suppliers;
create policy suppliers_write on public.suppliers for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists prices_read on public.material_prices;
create policy prices_read on public.material_prices for select to authenticated using (true);
drop policy if exists prices_write on public.material_prices;
create policy prices_write on public.material_prices for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists uses_read on public.material_uses;
create policy uses_read on public.material_uses for select to authenticated using (public.is_project_member(project_id));
drop policy if exists uses_write on public.material_uses;
create policy uses_write on public.material_uses for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists quotes_read on public.quotations;
create policy quotes_read on public.quotations for select to authenticated using (public.is_project_member(project_id));
drop policy if exists quotes_write on public.quotations;
create policy quotes_write on public.quotations for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists audit_read on public.audit_log;
create policy audit_read on public.audit_log for select to authenticated using (public.is_admin());

create or replace function public.write_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  row_id text;
begin
  row_id := coalesce(new.id, old.id)::text;
  insert into public.audit_log (actor_id, action, entity, entity_id, summary)
  values (
    auth.uid(),
    tg_op,
    tg_table_name,
    row_id,
    tg_op || ' ' || tg_table_name || ' ' || row_id
  );
  return coalesce(new, old);
end;
$$;

revoke all on function public.write_audit() from public, anon, authenticated;

do $$
declare
  target text;
begin
  foreach target in array ARRAY[
    'projects', 'boq_headers', 'work_orders', 'scope_changes',
    'suppliers', 'material_prices', 'material_uses', 'quotations'
  ]
  loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s', target);
    execute format(
      'create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.write_audit()',
      target
    );
  end loop;
end $$;

-- 20261103250000_contractor_control.sql
-- Contractor control: crews, package costs, equipment, workers, and daily files.

alter table public.projects
  add column if not exists contract_role text not null default 'tong_thau'
  check (contract_role in ('tong_thau', 'thau_van_hanh'));

create table if not exists public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  leader text,
  phone text,
  created_at timestamptz not null default now()
);

create table if not exists public.crew_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  crew_id uuid not null references public.crews (id) on delete cascade,
  title text not null,
  cost numeric not null default 0,
  status text not null default 'Open',
  created_at timestamptz not null default now()
);

create table if not exists public.equipment (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete set null,
  code text not null unique,
  name text not null,
  kind text,
  status text not null default 'Sẵn sàng',
  created_at timestamptz not null default now()
);

create table if not exists public.workers (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid references public.crews (id) on delete set null,
  full_name text not null,
  role_title text,
  phone text,
  photo_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  kind text not null check (kind in ('vat_lieu', 'cong_nhan', 'cong_trinh', 'tien_do', 'hoa_don', 'tep')),
  title text not null,
  file_url text not null,
  storage_key text not null,
  note text,
  taken_on date not null default current_date,
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on public.crews, public.crew_jobs, public.equipment, public.workers, public.documents to authenticated;

alter table public.crews enable row level security;
alter table public.crew_jobs enable row level security;
alter table public.equipment enable row level security;
alter table public.workers enable row level security;
alter table public.documents enable row level security;

drop policy if exists crews_read on public.crews;
create policy crews_read on public.crews for select to authenticated using (true);
drop policy if exists crews_write on public.crews;
create policy crews_write on public.crews for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists crew_jobs_read on public.crew_jobs;
create policy crew_jobs_read on public.crew_jobs for select to authenticated using (public.is_project_member(project_id));
drop policy if exists crew_jobs_write on public.crew_jobs;
create policy crew_jobs_write on public.crew_jobs for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists equipment_read on public.equipment;
create policy equipment_read on public.equipment for select to authenticated using (project_id is null or public.is_project_member(project_id));
drop policy if exists equipment_write on public.equipment;
create policy equipment_write on public.equipment for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists workers_read on public.workers;
create policy workers_read on public.workers for select to authenticated using (true);
drop policy if exists workers_write on public.workers;
create policy workers_write on public.workers for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists documents_read on public.documents;
create policy documents_read on public.documents
  for select to authenticated
  using (project_id is null or public.is_project_member(project_id));
drop policy if exists documents_write on public.documents;
create policy documents_write on public.documents
  for insert to authenticated
  with check (project_id is null or public.is_project_member(project_id));

-- 20261103260000_process_links.sql
-- Link crew handover, materials, people, and daily evidence to the same project and task.

alter table public.crew_jobs add column if not exists work_package_id uuid references public.work_packages (id) on delete set null;
alter table public.crew_jobs add column if not exists task_id uuid references public.tasks (id) on delete set null;

alter table public.workers add column if not exists profile_id uuid references public.profiles (id) on delete set null;
create unique index if not exists workers_profile_id_key on public.workers (profile_id) where profile_id is not null;

alter table public.material_uses add column if not exists task_id uuid references public.tasks (id) on delete set null;

alter table public.documents add column if not exists worker_id uuid references public.workers (id) on delete set null;
alter table public.documents add column if not exists material_price_id uuid references public.material_prices (id) on delete set null;
alter table public.documents add column if not exists equipment_id uuid references public.equipment (id) on delete set null;
alter table public.documents add column if not exists crew_job_id uuid references public.crew_jobs (id) on delete set null;
alter table public.documents add column if not exists created_by uuid references auth.users (id) on delete set null;

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  crew_id uuid references public.crews (id) on delete set null,
  worker_id uuid not null references public.workers (id) on delete cascade,
  work_date date not null default current_date,
  status text not null default 'Có mặt' check (status in ('Có mặt', 'Vắng', 'Nửa ngày')),
  note text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (worker_id, project_id, work_date)
);

grant select, insert, update, delete on public.attendance to authenticated;
alter table public.attendance enable row level security;

drop policy if exists attendance_read on public.attendance;
create policy attendance_read on public.attendance
  for select to authenticated using (public.is_project_member(project_id));
drop policy if exists attendance_insert on public.attendance;
create policy attendance_insert on public.attendance
  for insert to authenticated with check (public.is_project_member(project_id));
drop policy if exists attendance_update on public.attendance;
create policy attendance_update on public.attendance
  for update to authenticated using (public.is_project_member(project_id)) with check (public.is_project_member(project_id));

-- 20261103270000_stock_ledger.sql
-- Stock ledger. On-hand changes only through post_stock_move.

create sequence if not exists public.stock_move_seq;

create table if not exists public.stock_locations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  kind text not null default 'kho' check (kind in ('kho', 'cong_truong')),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.stock_items (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  kind text not null check (kind in ('vat_lieu', 'cong_cu')),
  unit text not null,
  material_price_id uuid references public.material_prices (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.stock_moves (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind text not null check (kind in ('nhap', 'xuat', 'chuyen')),
  location_id uuid not null references public.stock_locations (id) on delete restrict,
  to_location_id uuid references public.stock_locations (id) on delete restrict,
  supplier_id uuid references public.suppliers (id) on delete restrict,
  project_id uuid references public.projects (id) on delete restrict,
  task_id uuid references public.tasks (id) on delete restrict,
  receiver_worker_id uuid references public.workers (id) on delete restrict,
  receiver_name text,
  move_date date not null default current_date,
  note text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.stock_move_lines (
  id uuid primary key default gen_random_uuid(),
  move_id uuid not null references public.stock_moves (id) on delete cascade,
  item_id uuid not null references public.stock_items (id) on delete restrict,
  qty numeric not null check (qty > 0),
  unit_cost numeric not null default 0 check (unit_cost >= 0)
);

grant select on public.stock_locations, public.stock_items, public.stock_moves, public.stock_move_lines to authenticated;
grant insert, update, delete on public.stock_locations, public.stock_items to authenticated;

alter table public.stock_locations enable row level security;
alter table public.stock_items enable row level security;
alter table public.stock_moves enable row level security;
alter table public.stock_move_lines enable row level security;

drop policy if exists locations_read on public.stock_locations;
create policy locations_read on public.stock_locations for select to authenticated using (true);
drop policy if exists locations_write on public.stock_locations;
create policy locations_write on public.stock_locations for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists items_read on public.stock_items;
create policy items_read on public.stock_items for select to authenticated using (true);
drop policy if exists items_write on public.stock_items;
create policy items_write on public.stock_items for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists moves_read on public.stock_moves;
create policy moves_read on public.stock_moves for select to authenticated using (true);
drop policy if exists move_lines_read on public.stock_move_lines;
create policy move_lines_read on public.stock_move_lines for select to authenticated using (true);

create or replace function public.post_stock_move(p_body jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_kind text;
  v_location uuid;
  v_to uuid;
  v_supplier uuid;
  v_project uuid;
  v_task uuid;
  v_worker uuid;
  v_receiver text;
  v_date date;
  v_note text;
  v_code text;
  v_lines jsonb;
  v_line jsonb;
  v_item uuid;
  v_qty numeric;
  v_cost numeric;
  v_on_hand numeric;
  v_value numeric;
  v_index int;
begin
  if auth.uid() is null then
    raise exception 'Cần đăng nhập.';
  end if;
  if not public.is_admin() then
    raise exception 'Chỉ admin mới ghi kho.';
  end if;

  v_kind := p_body->>'kind';
  if v_kind not in ('nhap', 'xuat', 'chuyen') then
    raise exception 'Loại phiếu không hợp lệ.';
  end if;

  v_location := nullif(p_body->>'location_id', '')::uuid;
  v_to := nullif(p_body->>'to_location_id', '')::uuid;
  v_supplier := nullif(p_body->>'supplier_id', '')::uuid;
  v_project := nullif(p_body->>'project_id', '')::uuid;
  v_task := nullif(p_body->>'task_id', '')::uuid;
  v_worker := nullif(p_body->>'receiver_worker_id', '')::uuid;
  v_receiver := nullif(btrim(coalesce(p_body->>'receiver_name', '')), '');
  v_date := coalesce(nullif(p_body->>'move_date', '')::date, current_date);
  v_note := nullif(btrim(coalesce(p_body->>'note', '')), '');
  v_lines := p_body->'lines';

  if v_location is null then
    raise exception 'Chọn địa điểm.';
  end if;
  if not exists (select 1 from public.stock_locations where id = v_location) then
    raise exception 'Không có địa điểm.';
  end if;
  if v_kind = 'nhap' and v_supplier is null then
    raise exception 'Phiếu nhập phải chọn nhà cung cấp.';
  end if;
  if v_kind <> 'nhap' then
    v_supplier := null;
  end if;
  if v_kind = 'xuat' then
    if v_project is null then
      raise exception 'Phiếu xuất phải chọn công trình nhận.';
    end if;
    if v_worker is null and v_receiver is null then
      raise exception 'Ghi rõ người nhận bàn giao.';
    end if;
    v_to := null;
  end if;
  if v_kind = 'chuyen' then
    if v_to is null or v_to = v_location then
      raise exception 'Chọn kho đích khác kho nguồn.';
    end if;
    if not exists (select 1 from public.stock_locations where id = v_to) then
      raise exception 'Không có kho đích.';
    end if;
    v_project := null;
    v_task := null;
    v_worker := null;
    v_receiver := null;
  else
    v_to := null;
  end if;
  if v_task is not null then
    if v_project is null or not exists (
      select 1 from public.tasks where id = v_task and project_id = v_project
    ) then
      raise exception 'Hạng mục không thuộc công trình.';
    end if;
  end if;
  if jsonb_typeof(v_lines) is distinct from 'array' or jsonb_array_length(v_lines) = 0 then
    raise exception 'Phiếu chưa có dòng hàng.';
  end if;

  perform pg_advisory_xact_lock(814201);

  v_code := case v_kind
    when 'nhap' then 'NK-'
    when 'xuat' then 'XK-'
    else 'CK-'
  end || lpad(nextval('public.stock_move_seq')::text, 5, '0');

  insert into public.stock_moves (
    code, kind, location_id, to_location_id, supplier_id, project_id, task_id,
    receiver_worker_id, receiver_name, move_date, note, created_by
  ) values (
    v_code, v_kind, v_location, v_to, v_supplier, v_project, v_task,
    v_worker, v_receiver, v_date, v_note, auth.uid()
  ) returning id into v_id;

  for v_index in 0 .. jsonb_array_length(v_lines) - 1 loop
    v_line := v_lines->v_index;
    v_item := nullif(v_line->>'item_id', '')::uuid;
    v_qty := (v_line->>'qty')::numeric;
    v_cost := coalesce((v_line->>'unit_cost')::numeric, 0);
    if v_item is null or not exists (select 1 from public.stock_items where id = v_item) then
      raise exception 'Không có mặt hàng.';
    end if;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Số lượng phải lớn hơn 0.';
    end if;
    if v_cost < 0 then
      raise exception 'Đơn giá không âm.';
    end if;

    if v_kind <> 'nhap' then
      select coalesce(sum(signed_qty), 0), coalesce(sum(signed_value), 0)
      into v_on_hand, v_value
      from (
        select l.qty as signed_qty, l.qty * l.unit_cost as signed_value
        from public.stock_move_lines l
        join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_item and m.kind = 'nhap' and m.location_id = v_location
        union all
        select -l.qty, -l.qty * l.unit_cost
        from public.stock_move_lines l
        join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_item and m.kind = 'xuat' and m.location_id = v_location
        union all
        select -l.qty, -l.qty * l.unit_cost
        from public.stock_move_lines l
        join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_item and m.kind = 'chuyen' and m.location_id = v_location
        union all
        select l.qty, l.qty * l.unit_cost
        from public.stock_move_lines l
        join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_item and m.kind = 'chuyen' and m.to_location_id = v_location
      ) balances;
      if v_on_hand < v_qty then
        raise exception 'Không đủ tồn để xuất hoặc chuyển.';
      end if;
      v_cost := case when v_on_hand > 0 then v_value / v_on_hand else 0 end;
    end if;

    insert into public.stock_move_lines (move_id, item_id, qty, unit_cost)
    values (v_id, v_item, v_qty, v_cost);
  end loop;

  return v_id;
end;
$$;

revoke all on function public.post_stock_move(jsonb) from public;
grant execute on function public.post_stock_move(jsonb) to authenticated;

-- 20261103280000_approval_two_people.sql
-- A later approval level cannot be the same account as the level just recorded.

create or replace function public.decide_measurement(
  p_id uuid,
  p_action text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.measurements%rowtype;
  actor uuid := auth.uid();
  can_decide boolean := false;
  chain int := 1;
  next_level int;
  final_step boolean;
begin
  if actor is null then
    raise exception 'Phiên đăng nhập đã hết.';
  end if;

  select * into rec from public.measurements where id = p_id;
  if not found then
    raise exception 'Không tìm thấy phiếu.';
  end if;
  if rec.approval_status <> 'Pending Approval' then
    raise exception 'Phiếu không ở hàng chờ duyệt.';
  end if;

  select public.is_admin() or exists (
    select 1 from public.project_members m
    where m.project_id = rec.project_id
      and m.user_id = actor
      and m.member_role in ('approver', 'admin')
  ) into can_decide;

  if not can_decide then
    raise exception 'Bạn không có quyền duyệt phiếu này.';
  end if;

  select greatest(coalesce(approval_chain_length, 1), 1)
    into chain
  from public.app_settings
  where id = 1;
  if chain is null or chain < 1 then
    chain := 1;
  end if;

  if p_action = 'reject' then
    if coalesce(btrim(p_reason), '') = '' then
      raise exception 'Cần lý do từ chối.';
    end if;
    update public.measurements
      set approval_status = 'Rejected',
          reject_reason = btrim(p_reason),
          approved_by = actor,
          approved_at = now(),
          approval_level = 0,
          certified = false
      where id = p_id
      returning * into rec;
  elsif p_action = 'approve' then
    if chain > 1 and rec.approval_level > 0 and rec.approved_by = actor then
      raise exception 'Cấp trước do bạn duyệt. Cấp này cần một người khác.';
    end if;
    next_level := rec.approval_level + 1;
    final_step := next_level >= chain;
    if not final_step then
      update public.measurements
        set approval_level = next_level,
            approved_by = actor,
            approved_at = now()
        where id = p_id
        returning * into rec;
    else
      update public.measurements
        set approval_status = 'Approved',
            approval_level = next_level,
            certified = (rec.entry_kind = 'nghiem_thu'),
            approved_by = actor,
            approved_at = now()
        where id = p_id
        returning * into rec;
    end if;
  else
    raise exception 'Thao tác duyệt không hợp lệ.';
  end if;

  return jsonb_build_object(
    'measurement_book', rec.slip_code,
    'approval_status', rec.approval_status,
    'approval_level', rec.approval_level,
    'approval_levels', chain,
    'awaiting_next_level', case when rec.approval_status = 'Pending Approval' then 1 else 0 end,
    'certified', case when rec.certified then 1 else 0 end,
    'entry_kind', rec.entry_kind,
    'ledger', case when rec.entry_kind = 'nghiem_thu' then 'accepted' else 'executed' end,
    'project', rec.project_id,
    'measured_total', rec.quantity
  );
end;
$$;

revoke all on function public.decide_measurement(uuid, text, text) from public, anon;
grant execute on function public.decide_measurement(uuid, text, text) to authenticated;

-- 20261104100000_perf_indexes.sql
-- Performance indexes for daily field activity filters and list screens.

-- Approvals queue filters by status first (status was trailing in old composite).
create index if not exists measurements_pending_created_idx
  on public.measurements (approval_status, created_at desc)
  where approval_status = 'Pending Approval';

-- Ledger / WBS progress by BOQ line.
create index if not exists measurements_boq_item_idx
  on public.measurements (boq_item_id)
  where boq_item_id is not null;

-- Date filter / reporting by project day.
create index if not exists measurements_project_date_idx
  on public.measurements (project_id, measurement_date desc);

-- Diary upsert key used by POST /api/diaries.
create index if not exists diaries_project_date_author_idx
  on public.diaries (project_id, diary_date, created_by);

-- Idempotent client retries.
create index if not exists measurements_client_request_idx
  on public.measurements (client_request_id)
  where client_request_id is not null;

create index if not exists diaries_client_request_idx
  on public.diaries (client_request_id)
  where client_request_id is not null;

-- Project list / member scoping.
create index if not exists project_members_user_idx
  on public.project_members (user_id, member_role);

-- Stock journal newest-first (UI only needs recent moves).
do $$
begin
  if to_regclass('public.stock_moves') is not null then
    execute 'create index if not exists stock_moves_date_idx on public.stock_moves (move_date desc, created_at desc)';
  end if;
end $$;

-- 20261214120000_process_gap.sql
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

-- 20261214130000_stock_draft.sql
alter table public.stock_moves
  add column if not exists status text not null default 'posted';

alter table public.stock_moves drop constraint if exists stock_moves_status_check;
alter table public.stock_moves
  add constraint stock_moves_status_check check (status in ('draft', 'posted'));

alter table public.measurements
  add column if not exists work_order_id uuid references public.work_orders (id) on delete set null;

create or replace function public.post_stock_move(p_body jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_kind text;
  v_location uuid;
  v_to uuid;
  v_supplier uuid;
  v_project uuid;
  v_task uuid;
  v_worker uuid;
  v_receiver text;
  v_date date;
  v_note text;
  v_code text;
  v_lines jsonb;
  v_line jsonb;
  v_item uuid;
  v_qty numeric;
  v_cost numeric;
  v_on_hand numeric;
  v_value numeric;
  v_index int;
  v_status text;
begin
  if auth.uid() is null then
    raise exception 'Cần đăng nhập.';
  end if;
  if not public.is_admin() then
    raise exception 'Chỉ admin mới ghi kho.';
  end if;

  v_kind := p_body->>'kind';
  if v_kind not in ('nhap', 'xuat', 'chuyen') then
    raise exception 'Loại phiếu không hợp lệ.';
  end if;

  v_status := coalesce(nullif(p_body->>'status', ''), 'posted');
  if v_status not in ('draft', 'posted') then
    raise exception 'Trạng thái phiếu không hợp lệ.';
  end if;

  v_location := nullif(p_body->>'location_id', '')::uuid;
  v_to := nullif(p_body->>'to_location_id', '')::uuid;
  v_supplier := nullif(p_body->>'supplier_id', '')::uuid;
  v_project := nullif(p_body->>'project_id', '')::uuid;
  v_task := nullif(p_body->>'task_id', '')::uuid;
  v_worker := nullif(p_body->>'receiver_worker_id', '')::uuid;
  v_receiver := nullif(btrim(coalesce(p_body->>'receiver_name', '')), '');
  v_date := coalesce(nullif(p_body->>'move_date', '')::date, current_date);
  v_note := nullif(btrim(coalesce(p_body->>'note', '')), '');
  v_lines := p_body->'lines';

  if v_location is null then
    raise exception 'Chọn địa điểm.';
  end if;
  if not exists (select 1 from public.stock_locations where id = v_location) then
    raise exception 'Không có địa điểm.';
  end if;
  if v_kind = 'nhap' and v_supplier is null then
    raise exception 'Phiếu nhập phải chọn nhà cung cấp.';
  end if;
  if v_kind <> 'nhap' then
    v_supplier := null;
  end if;
  if v_kind = 'xuat' then
    if v_project is null then
      raise exception 'Phiếu xuất phải chọn công trình nhận.';
    end if;
    if v_worker is null and v_receiver is null then
      raise exception 'Ghi rõ người nhận bàn giao.';
    end if;
    v_to := null;
  end if;
  if v_kind = 'chuyen' then
    if v_to is null or v_to = v_location then
      raise exception 'Chọn kho đích khác kho nguồn.';
    end if;
    if not exists (select 1 from public.stock_locations where id = v_to) then
      raise exception 'Không có kho đích.';
    end if;
    v_project := null;
    v_task := null;
    v_worker := null;
    v_receiver := null;
  else
    v_to := null;
  end if;
  if v_task is not null then
    if v_project is null or not exists (
      select 1 from public.tasks where id = v_task and project_id = v_project
    ) then
      raise exception 'Hạng mục không thuộc công trình.';
    end if;
  end if;
  if jsonb_typeof(v_lines) is distinct from 'array' or jsonb_array_length(v_lines) = 0 then
    raise exception 'Phiếu chưa có dòng hàng.';
  end if;

  perform pg_advisory_xact_lock(814201);

  v_code := case v_kind
    when 'nhap' then 'NK-'
    when 'xuat' then 'XK-'
    else 'CK-'
  end || lpad(nextval('public.stock_move_seq')::text, 5, '0');

  insert into public.stock_moves (
    code, kind, location_id, to_location_id, supplier_id, project_id, task_id,
    receiver_worker_id, receiver_name, move_date, note, created_by, status
  ) values (
    v_code, v_kind, v_location, v_to, v_supplier, v_project, v_task,
    v_worker, v_receiver, v_date, v_note, auth.uid(), v_status
  ) returning id into v_id;

  for v_index in 0 .. jsonb_array_length(v_lines) - 1 loop
    v_line := v_lines->v_index;
    v_item := nullif(v_line->>'item_id', '')::uuid;
    v_qty := (v_line->>'qty')::numeric;
    v_cost := coalesce((v_line->>'unit_cost')::numeric, 0);
    if v_item is null or not exists (select 1 from public.stock_items where id = v_item) then
      raise exception 'Không có mặt hàng.';
    end if;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Số lượng phải lớn hơn 0.';
    end if;
    if v_cost < 0 then
      raise exception 'Đơn giá không âm.';
    end if;

    if v_kind <> 'nhap' and v_status = 'posted' then
      select coalesce(sum(signed_qty), 0), coalesce(sum(signed_value), 0)
      into v_on_hand, v_value
      from (
        select l.qty as signed_qty, l.qty * l.unit_cost as signed_value
        from public.stock_move_lines l
        join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_item and m.kind = 'nhap' and m.location_id = v_location and m.status = 'posted'
        union all
        select -l.qty, -l.qty * l.unit_cost
        from public.stock_move_lines l
        join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_item and m.kind = 'xuat' and m.location_id = v_location and m.status = 'posted'
        union all
        select -l.qty, -l.qty * l.unit_cost
        from public.stock_move_lines l
        join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_item and m.kind = 'chuyen' and m.location_id = v_location and m.status = 'posted'
        union all
        select l.qty, l.qty * l.unit_cost
        from public.stock_move_lines l
        join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_item and m.kind = 'chuyen' and m.to_location_id = v_location and m.status = 'posted'
      ) balances;
      if v_on_hand < v_qty then
        raise exception 'Không đủ tồn để xuất hoặc chuyển.';
      end if;
      v_cost := case when v_on_hand > 0 then v_value / v_on_hand else 0 end;
    end if;

    insert into public.stock_move_lines (move_id, item_id, qty, unit_cost)
    values (v_id, v_item, v_qty, v_cost);
  end loop;

  return v_id;
end;
$$;

revoke all on function public.post_stock_move(jsonb) from public;
grant execute on function public.post_stock_move(jsonb) to authenticated;

create or replace function public.confirm_stock_move(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_location uuid;
  v_status text;
  v_line record;
  v_on_hand numeric;
  v_value numeric;
  v_cost numeric;
begin
  if auth.uid() is null then
    raise exception 'Cần đăng nhập.';
  end if;
  if not public.is_admin() then
    raise exception 'Chỉ admin mới ghi kho.';
  end if;
  select kind, location_id, status into v_kind, v_location, v_status
  from public.stock_moves where id = p_id;
  if v_status is null then
    raise exception 'Không có phiếu kho.';
  end if;
  if v_status <> 'draft' then
    raise exception 'Phiếu không ở trạng thái nháp.';
  end if;

  perform pg_advisory_xact_lock(814201);

  if v_kind <> 'nhap' then
    for v_line in
      select id, item_id, qty from public.stock_move_lines where move_id = p_id
    loop
      select coalesce(sum(signed_qty), 0), coalesce(sum(signed_value), 0)
      into v_on_hand, v_value
      from (
        select l.qty as signed_qty, l.qty * l.unit_cost as signed_value
        from public.stock_move_lines l
        join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_line.item_id and m.kind = 'nhap' and m.location_id = v_location and m.status = 'posted'
        union all
        select -l.qty, -l.qty * l.unit_cost
        from public.stock_move_lines l
        join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_line.item_id and m.kind = 'xuat' and m.location_id = v_location and m.status = 'posted'
        union all
        select -l.qty, -l.qty * l.unit_cost
        from public.stock_move_lines l
        join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_line.item_id and m.kind = 'chuyen' and m.location_id = v_location and m.status = 'posted'
        union all
        select l.qty, l.qty * l.unit_cost
        from public.stock_move_lines l
        join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_line.item_id and m.kind = 'chuyen' and m.to_location_id = v_location and m.status = 'posted'
      ) balances;
      if v_on_hand < v_line.qty then
        raise exception 'Không đủ tồn để xuất hoặc chuyển.';
      end if;
      v_cost := case when v_on_hand > 0 then v_value / v_on_hand else 0 end;
      update public.stock_move_lines set unit_cost = v_cost where id = v_line.id;
    end loop;
  end if;

  update public.stock_moves set status = 'posted' where id = p_id;
  return p_id;
end;
$$;

revoke all on function public.confirm_stock_move(uuid) from public;
grant execute on function public.confirm_stock_move(uuid) to authenticated;

-- 20261214140000_cash_and_letters.sql
-- Cash book S07-DN and incoming/outgoing letter registers.
-- Posted vouchers and issued numbers are insert-only.

create table if not exists public.cash_books (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete restrict,
  name text not null,
  opening_balance numeric not null default 0,
  opening_on date not null default current_date,
  created_at timestamptz not null default now(),
  check (opening_balance >= 0 and opening_balance = trunc(opening_balance))
);

create unique index if not exists cash_books_one_project
  on public.cash_books (project_id) where project_id is not null;
create unique index if not exists cash_books_one_office
  on public.cash_books ((1)) where project_id is null;

create table if not exists public.cash_entries (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.cash_books (id) on delete restrict,
  kind text not null check (kind in ('thu', 'chi')),
  code text not null,
  book_date date not null,
  voucher_date date not null,
  description text not null,
  amount numeric not null check (amount > 0 and amount = trunc(amount)),
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (book_id, code)
);

create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('den', 'di')),
  book_year int not null check (book_year between 2000 and 2100),
  seq int not null check (seq > 0),
  symbol text not null default '',
  arrived_on date,
  issued_on date,
  document_on date,
  sender text,
  recipient text,
  signer text,
  summary text not null,
  copy_count int,
  sent_on date,
  note text,
  file_url text,
  project_id uuid references public.projects (id) on delete set null,
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (direction, book_year, seq)
);

grant select on public.cash_books, public.cash_entries, public.letters to authenticated;

alter table public.cash_books enable row level security;
alter table public.cash_entries enable row level security;
alter table public.letters enable row level security;

drop policy if exists cash_books_select on public.cash_books;
create policy cash_books_select on public.cash_books
for select to authenticated
using (
  (project_id is null and public.is_admin())
  or (project_id is not null and public.is_project_member(project_id))
);

drop policy if exists cash_entries_select on public.cash_entries;
create policy cash_entries_select on public.cash_entries
for select to authenticated
using (
  exists (
    select 1 from public.cash_books b
    where b.id = cash_entries.book_id
      and (
        (b.project_id is null and public.is_admin())
        or (b.project_id is not null and public.is_project_member(b.project_id))
      )
  )
);

drop policy if exists letters_select on public.letters;
create policy letters_select on public.letters
for select to authenticated
using (true);

create or replace function public.post_cash_entry(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_book uuid;
  v_project uuid;
  v_kind text;
  v_amount numeric;
  v_note text;
  v_book_date date;
  v_voucher_date date;
  v_opening numeric;
  v_opening_on date;
  v_balance numeric;
  v_seq int;
  v_code text;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Cần đăng nhập.';
  end if;
  if not public.is_admin() then
    raise exception 'Chỉ admin mới ghi sổ quỹ.';
  end if;

  v_kind := p_body->>'kind';
  if v_kind not in ('thu', 'chi') then
    raise exception 'Chọn thu hoặc chi.';
  end if;
  v_amount := (p_body->>'amount')::numeric;
  if v_amount is null or v_amount <> trunc(v_amount) or v_amount <= 0 then
    raise exception 'Số tiền phải lớn hơn 0.';
  end if;
  v_note := nullif(btrim(coalesce(p_body->>'description', '')), '');
  if v_note is null then
    raise exception 'Nhập diễn giải.';
  end if;
  v_book_date := (p_body->>'book_date')::date;
  v_voucher_date := (p_body->>'voucher_date')::date;
  if v_book_date is null or v_voucher_date is null then
    raise exception 'Ngày không hợp lệ.';
  end if;

  if coalesce(p_body->>'book', '') = 'van_phong' then
    select id, opening_balance, opening_on into v_book, v_opening, v_opening_on
    from public.cash_books where project_id is null;
    if v_book is null then
      insert into public.cash_books (name) values ('Quỹ văn phòng')
      returning id, opening_balance, opening_on into v_book, v_opening, v_opening_on;
    end if;
  else
    select id into v_project from public.projects where code = p_body->>'book';
    if v_project is null then
      raise exception 'Không tìm thấy công trình.';
    end if;
    select id, opening_balance, opening_on into v_book, v_opening, v_opening_on
    from public.cash_books where project_id = v_project;
    if v_book is null then
      insert into public.cash_books (project_id, name)
      select id, name from public.projects where id = v_project
      returning id, opening_balance, opening_on into v_book, v_opening, v_opening_on;
    end if;
  end if;

  perform pg_advisory_xact_lock(814202, hashtext(v_book::text));

  if v_book_date < v_opening_on then
    raise exception 'Ngày ghi sổ không trước ngày tồn đầu.';
  end if;

  select v_opening + coalesce(sum(case when kind = 'thu' then amount else -amount end), 0)
  into v_balance
  from public.cash_entries
  where book_id = v_book;

  if v_kind = 'chi' and v_amount > v_balance then
    raise exception 'Không đủ tiền trong quỹ.';
  end if;

  select coalesce(max(substring(code from 4)::int), 0) + 1
  into v_seq
  from public.cash_entries
  where book_id = v_book and code like case when v_kind = 'thu' then 'PT-%' else 'PC-%' end;
  v_code := case when v_kind = 'thu' then 'PT-' else 'PC-' end || lpad(v_seq::text, 5, '0');

  insert into public.cash_entries (
    book_id, kind, code, book_date, voucher_date, description, amount, created_by
  ) values (
    v_book, v_kind, v_code, v_book_date, v_voucher_date, v_note, v_amount, auth.uid()
  ) returning id into v_id;

  return jsonb_build_object(
    'id', v_id,
    'code', v_code,
    'balance', case when v_kind = 'thu' then v_balance + v_amount else v_balance - v_amount end
  );
end;
$$;

create or replace function public.set_cash_opening(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_book uuid;
  v_project uuid;
  v_amount numeric;
  v_on date;
begin
  if auth.uid() is null then
    raise exception 'Cần đăng nhập.';
  end if;
  if not public.is_admin() then
    raise exception 'Chỉ admin mới ghi sổ quỹ.';
  end if;
  v_amount := (p_body->>'opening_balance')::numeric;
  if v_amount is null or v_amount < 0 or v_amount <> trunc(v_amount) then
    raise exception 'Tồn đầu phải là số tiền không âm.';
  end if;
  v_on := (p_body->>'opening_on')::date;
  if v_on is null then
    raise exception 'Ngày không hợp lệ.';
  end if;

  if coalesce(p_body->>'book', '') = 'van_phong' then
    select id into v_book from public.cash_books where project_id is null;
    if v_book is null then
      insert into public.cash_books (name, opening_balance, opening_on)
      values ('Quỹ văn phòng', v_amount, v_on)
      returning id into v_book;
      return jsonb_build_object('id', v_book, 'opening_balance', v_amount);
    end if;
  else
    select id into v_project from public.projects where code = p_body->>'book';
    if v_project is null then
      raise exception 'Không tìm thấy công trình.';
    end if;
    select id into v_book from public.cash_books where project_id = v_project;
    if v_book is null then
      insert into public.cash_books (project_id, name, opening_balance, opening_on)
      select id, name, v_amount, v_on from public.projects where id = v_project
      returning id into v_book;
      return jsonb_build_object('id', v_book, 'opening_balance', v_amount);
    end if;
  end if;

  if exists (select 1 from public.cash_entries where book_id = v_book) then
    raise exception 'Đã có phiếu thì không sửa tồn đầu.';
  end if;
  update public.cash_books set opening_balance = v_amount, opening_on = v_on where id = v_book;
  return jsonb_build_object('id', v_book, 'opening_balance', v_amount);
end;
$$;

create or replace function public.register_letter(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_direction text;
  v_year int;
  v_seq int;
  v_symbol text;
  v_summary text;
  v_date date;
  v_id uuid;
  v_copies int;
begin
  if auth.uid() is null then
    raise exception 'Cần đăng nhập.';
  end if;
  if not public.is_admin() then
    raise exception 'Chỉ admin mới ghi sổ công văn.';
  end if;

  v_direction := p_body->>'direction';
  if v_direction not in ('den', 'di') then
    raise exception 'Chọn văn bản đến hoặc đi.';
  end if;
  v_summary := nullif(btrim(coalesce(p_body->>'summary', '')), '');
  if v_summary is null then
    raise exception 'Nhập trích yếu.';
  end if;
  v_symbol := btrim(coalesce(p_body->>'symbol', ''));
  v_date := (p_body->>'on')::date;
  if v_date is null then
    raise exception 'Ngày không hợp lệ.';
  end if;
  v_year := extract(year from v_date)::int;

  if v_direction = 'den' then
    if nullif(btrim(coalesce(p_body->>'sender', '')), '') is null then
      raise exception 'Nhập nơi gửi.';
    end if;
    if nullif(btrim(coalesce(p_body->>'recipient', '')), '') is null then
      raise exception 'Nhập người nhận.';
    end if;
    if nullif(p_body->>'document_on', '') is null then
      raise exception 'Ngày không hợp lệ.';
    end if;
  else
    if v_symbol = '' then
      raise exception 'Nhập ký hiệu.';
    end if;
    if nullif(btrim(coalesce(p_body->>'signer', '')), '') is null then
      raise exception 'Nhập người ký.';
    end if;
    if nullif(btrim(coalesce(p_body->>'recipient', '')), '') is null then
      raise exception 'Nhập nơi nhận.';
    end if;
    v_copies := coalesce((p_body->>'copy_count')::int, 0);
    if v_copies < 1 then
      raise exception 'Số bản ít nhất là 1.';
    end if;
  end if;

  perform pg_advisory_xact_lock(814203, v_year + case when v_direction = 'den' then 0 else 10000 end);

  select coalesce(max(seq), 0) + 1 into v_seq
  from public.letters
  where direction = v_direction and book_year = v_year;

  insert into public.letters (
    direction, book_year, seq, symbol, arrived_on, issued_on, document_on,
    sender, recipient, signer, summary, copy_count, sent_on, note, file_url, project_id, created_by
  ) values (
    v_direction,
    v_year,
    v_seq,
    v_symbol,
    case when v_direction = 'den' then v_date else null end,
    case when v_direction = 'di' then v_date else null end,
    case when v_direction = 'den' then nullif(p_body->>'document_on', '')::date else v_date end,
    nullif(btrim(coalesce(p_body->>'sender', '')), ''),
    nullif(btrim(coalesce(p_body->>'recipient', '')), ''),
    nullif(btrim(coalesce(p_body->>'signer', '')), ''),
    v_summary,
    case when v_direction = 'di' then v_copies else null end,
    nullif(p_body->>'sent_on', '')::date,
    nullif(btrim(coalesce(p_body->>'note', '')), ''),
    nullif(btrim(coalesce(p_body->>'file_url', '')), ''),
    nullif(p_body->>'project_id', '')::uuid,
    auth.uid()
  ) returning id into v_id;

  return jsonb_build_object('id', v_id, 'seq', v_seq, 'symbol', v_symbol, 'year', v_year);
end;
$$;

revoke all on function public.post_cash_entry(jsonb) from public;
revoke all on function public.set_cash_opening(jsonb) from public;
revoke all on function public.register_letter(jsonb) from public;
grant execute on function public.post_cash_entry(jsonb) to authenticated;
grant execute on function public.set_cash_opening(jsonb) to authenticated;
grant execute on function public.register_letter(jsonb) to authenticated;

-- 20261214150000_process_situations.sql
-- Situations that close acceptance, payment, schedule, cash, letters, and stock.

alter table public.scope_changes
  add column if not exists decision_note text;

alter table public.tasks
  add column if not exists delay_reason text,
  add column if not exists recovery_note text;

alter table public.diaries
  add column if not exists instruction_note text;

alter table public.payment_certificates
  add column if not exists advance_recovery numeric not null default 0,
  add column if not exists return_reason text;

alter table public.payment_certificates drop constraint if exists payment_certificates_status_check;
alter table public.payment_certificates
  add constraint payment_certificates_status_check
  check (status in ('draft', 'submitted', 'confirmed', 'cancelled'));

grant delete on public.payment_lines to authenticated;

create table if not exists public.contract_advances (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  amount numeric not null check (amount > 0 and amount = trunc(amount)),
  received_on date not null,
  note text,
  created_at timestamptz not null default now()
);

grant select, insert on public.contract_advances to authenticated;
alter table public.contract_advances enable row level security;
drop policy if exists contract_advances_select on public.contract_advances;
create policy contract_advances_select on public.contract_advances
  for select to authenticated using (public.is_project_member(project_id));
drop policy if exists contract_advances_write on public.contract_advances;
create policy contract_advances_write on public.contract_advances
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.cash_entries drop constraint if exists cash_entries_kind_check;
alter table public.cash_entries
  add constraint cash_entries_kind_check check (kind in ('thu', 'chi', 'tam_ung', 'hoan_ung'));
alter table public.cash_entries
  add column if not exists counterparty text not null default '',
  add column if not exists transfer_group uuid;

alter table public.letters
  add column if not exists status text not null default 'chua_giao',
  add column if not exists due_on date,
  add column if not exists assignee text,
  add column if not exists reply_to uuid references public.letters (id) on delete restrict;
alter table public.letters drop constraint if exists letters_status_check;
alter table public.letters
  add constraint letters_status_check check (status in ('chua_giao', 'dang_xu_ly', 'da_xong'));

alter table public.stock_moves drop constraint if exists stock_moves_kind_check;
alter table public.stock_moves
  add constraint stock_moves_kind_check check (kind in ('nhap', 'xuat', 'chuyen', 'tra'));
alter table public.stock_moves drop constraint if exists stock_moves_status_check;
alter table public.stock_moves
  add constraint stock_moves_status_check check (status in ('draft', 'posted', 'void'));

create or replace function public.post_cash_entry(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_book uuid;
  v_project uuid;
  v_kind text;
  v_amount numeric;
  v_note text;
  v_party text;
  v_book_date date;
  v_voucher_date date;
  v_opening numeric;
  v_opening_on date;
  v_balance numeric;
  v_open numeric;
  v_seq int;
  v_prefix text;
  v_code text;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập.'; end if;
  if not public.is_admin() then raise exception 'Chỉ admin mới ghi sổ quỹ.'; end if;
  v_kind := p_body->>'kind';
  if v_kind not in ('thu', 'chi', 'tam_ung', 'hoan_ung') then raise exception 'Chọn thu hoặc chi.'; end if;
  v_amount := (p_body->>'amount')::numeric;
  if v_amount is null or v_amount <> trunc(v_amount) or v_amount <= 0 then raise exception 'Số tiền phải lớn hơn 0.'; end if;
  v_note := nullif(btrim(coalesce(p_body->>'description', '')), '');
  if v_note is null then raise exception 'Nhập diễn giải.'; end if;
  v_party := nullif(btrim(coalesce(p_body->>'counterparty', '')), '');
  if v_party is null then raise exception 'Nhập người nộp hoặc người nhận.'; end if;
  v_book_date := (p_body->>'book_date')::date;
  v_voucher_date := (p_body->>'voucher_date')::date;
  if v_book_date is null or v_voucher_date is null then raise exception 'Ngày không hợp lệ.'; end if;

  if coalesce(p_body->>'book', '') = 'van_phong' then
    select id, opening_balance, opening_on into v_book, v_opening, v_opening_on from public.cash_books where project_id is null;
    if v_book is null then
      insert into public.cash_books (name) values ('Quỹ văn phòng') returning id, opening_balance, opening_on into v_book, v_opening, v_opening_on;
    end if;
  else
    select id into v_project from public.projects where code = p_body->>'book';
    if v_project is null then raise exception 'Không tìm thấy công trình.'; end if;
    select id, opening_balance, opening_on into v_book, v_opening, v_opening_on from public.cash_books where project_id = v_project;
    if v_book is null then
      insert into public.cash_books (project_id, name)
      select id, name from public.projects where id = v_project
      returning id, opening_balance, opening_on into v_book, v_opening, v_opening_on;
    end if;
  end if;

  perform pg_advisory_xact_lock(814202, hashtext(v_book::text));
  if v_book_date < v_opening_on then raise exception 'Ngày ghi sổ không trước ngày tồn đầu.'; end if;
  select v_opening + coalesce(sum(case when kind in ('thu', 'hoan_ung') then amount else -amount end), 0)
  into v_balance from public.cash_entries where book_id = v_book;
  if v_kind in ('chi', 'tam_ung') and v_amount > v_balance then raise exception 'Không đủ tiền trong quỹ.'; end if;
  if v_kind = 'hoan_ung' then
    select coalesce(sum(case when kind = 'tam_ung' then amount when kind = 'hoan_ung' then -amount else 0 end), 0)
    into v_open from public.cash_entries where book_id = v_book and counterparty = v_party;
    if v_amount > v_open then raise exception 'Hoàn ứng vượt tạm ứng còn lại.'; end if;
  end if;

  v_prefix := case v_kind when 'thu' then 'PT-' when 'chi' then 'PC-' when 'tam_ung' then 'TU-' else 'HU-' end;
  select coalesce(max(substring(code from 4)::int), 0) + 1 into v_seq
  from public.cash_entries where book_id = v_book and code like v_prefix || '%';
  v_code := v_prefix || lpad(v_seq::text, 5, '0');
  insert into public.cash_entries (book_id, kind, code, book_date, voucher_date, description, amount, counterparty, created_by)
  values (v_book, v_kind, v_code, v_book_date, v_voucher_date, v_note, v_amount, v_party, auth.uid())
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'code', v_code, 'balance', v_balance + case when v_kind in ('thu', 'hoan_ung') then v_amount else -v_amount end);
end;
$$;

create or replace function public.post_cash_transfer(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_from text := p_body->>'from_book';
  v_to text := p_body->>'to_book';
  v_amount numeric := (p_body->>'amount')::numeric;
  v_date date := (p_body->>'book_date')::date;
  v_note text := nullif(btrim(coalesce(p_body->>'description', '')), '');
  v_group uuid := gen_random_uuid();
  v_out jsonb;
  v_in jsonb;
begin
  if v_from is null or v_to is null or v_from = v_to then raise exception 'Chọn hai quỹ khác nhau.'; end if;
  if v_note is null then raise exception 'Nhập diễn giải.'; end if;
  if v_date is null then raise exception 'Ngày không hợp lệ.'; end if;
  v_out := public.post_cash_entry(jsonb_build_object(
    'book', v_from, 'kind', 'chi', 'amount', v_amount, 'description', v_note,
    'counterparty', v_to, 'book_date', v_date, 'voucher_date', v_date
  ));
  v_in := public.post_cash_entry(jsonb_build_object(
    'book', v_to, 'kind', 'thu', 'amount', v_amount, 'description', v_note,
    'counterparty', v_from, 'book_date', v_date, 'voucher_date', v_date
  ));
  update public.cash_entries set transfer_group = v_group
  where id in ((v_out->>'id')::uuid, (v_in->>'id')::uuid);
  return jsonb_build_object('transfer_group', v_group);
end;
$$;

create or replace function public.set_letter_progress(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := nullif(p_body->>'id', '')::uuid;
  v_status text := p_body->>'status';
  v_due date := nullif(p_body->>'due_on', '')::date;
  v_arrived date;
  v_direction text;
begin
  if not public.is_admin() then raise exception 'Chỉ admin mới ghi sổ công văn.'; end if;
  if v_status not in ('chua_giao', 'dang_xu_ly', 'da_xong') then raise exception 'Trạng thái không hợp lệ.'; end if;
  select direction, arrived_on into v_direction, v_arrived from public.letters where id = v_id;
  if v_direction is null then raise exception 'Không có văn bản.'; end if;
  if v_direction <> 'den' then raise exception 'Chỉ văn bản đến cần theo dõi xử lý.'; end if;
  if v_due is not null and v_arrived is not null and v_due < v_arrived then raise exception 'Hạn xử lý không trước ngày đến.'; end if;
  update public.letters set status = v_status, due_on = v_due, assignee = nullif(btrim(coalesce(p_body->>'assignee', '')), '') where id = v_id;
  return jsonb_build_object('id', v_id, 'status', v_status);
end;
$$;

create or replace function public.void_stock_move(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if not public.is_admin() then raise exception 'Chỉ admin mới ghi kho.'; end if;
  select status into v_status from public.stock_moves where id = p_id;
  if v_status is null then raise exception 'Không có phiếu kho.'; end if;
  if v_status <> 'draft' then raise exception 'Chỉ hủy phiếu nháp.'; end if;
  update public.stock_moves set status = 'void' where id = p_id;
  return p_id;
end;
$$;

create or replace function public.save_stock_return(p_body jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_location uuid := nullif(p_body->>'location_id', '')::uuid;
  v_project uuid := nullif(p_body->>'project_id', '')::uuid;
  v_date date := coalesce(nullif(p_body->>'move_date', '')::date, current_date);
  v_lines jsonb := p_body->'lines';
  v_line jsonb;
  v_index int;
  v_code text;
begin
  if not public.is_admin() then raise exception 'Chỉ admin mới ghi kho.'; end if;
  if v_location is null then raise exception 'Chọn địa điểm.'; end if;
  if v_project is null then raise exception 'Phiếu trả phải chọn công trình.'; end if;
  if jsonb_typeof(v_lines) is distinct from 'array' or jsonb_array_length(v_lines) = 0 then raise exception 'Phiếu chưa có dòng hàng.'; end if;
  v_code := 'NT-' || lpad(nextval('public.stock_move_seq')::text, 5, '0');
  insert into public.stock_moves (code, kind, location_id, project_id, move_date, note, created_by, status)
  values (v_code, 'tra', v_location, v_project, v_date, nullif(btrim(coalesce(p_body->>'note', '')), ''), auth.uid(), 'draft')
  returning id into v_id;
  for v_index in 0 .. jsonb_array_length(v_lines) - 1 loop
    v_line := v_lines->v_index;
    if coalesce((v_line->>'qty')::numeric, 0) <= 0 then raise exception 'Số lượng phải lớn hơn 0.'; end if;
    insert into public.stock_move_lines (move_id, item_id, qty, unit_cost)
    values (v_id, (v_line->>'item_id')::uuid, (v_line->>'qty')::numeric, 0);
  end loop;
  return v_id;
end;
$$;

create or replace function public.confirm_stock_move(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_location uuid;
  v_status text;
  v_line record;
  v_on_hand numeric;
  v_value numeric;
  v_cost numeric;
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập.'; end if;
  if not public.is_admin() then raise exception 'Chỉ admin mới ghi kho.'; end if;
  select kind, location_id, status into v_kind, v_location, v_status from public.stock_moves where id = p_id;
  if v_status is null then raise exception 'Không có phiếu kho.'; end if;
  if v_status <> 'draft' then raise exception 'Phiếu không ở trạng thái nháp.'; end if;
  perform pg_advisory_xact_lock(814201);
  if v_kind in ('xuat', 'chuyen') then
    for v_line in select id, item_id, qty from public.stock_move_lines where move_id = p_id loop
      select coalesce(sum(signed_qty), 0), coalesce(sum(signed_value), 0) into v_on_hand, v_value
      from (
        select l.qty as signed_qty, l.qty * l.unit_cost as signed_value
        from public.stock_move_lines l join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_line.item_id and m.kind in ('nhap', 'tra') and m.location_id = v_location and m.status = 'posted'
        union all
        select -l.qty, -l.qty * l.unit_cost
        from public.stock_move_lines l join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_line.item_id and m.kind = 'xuat' and m.location_id = v_location and m.status = 'posted'
        union all
        select -l.qty, -l.qty * l.unit_cost
        from public.stock_move_lines l join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_line.item_id and m.kind = 'chuyen' and m.location_id = v_location and m.status = 'posted'
        union all
        select l.qty, l.qty * l.unit_cost
        from public.stock_move_lines l join public.stock_moves m on m.id = l.move_id
        where l.item_id = v_line.item_id and m.kind = 'chuyen' and m.to_location_id = v_location and m.status = 'posted'
      ) balances;
      if v_on_hand < v_line.qty then raise exception 'Không đủ tồn để xuất hoặc chuyển.'; end if;
      v_cost := case when v_on_hand > 0 then v_value / v_on_hand else 0 end;
      update public.stock_move_lines set unit_cost = v_cost where id = v_line.id;
    end loop;
  end if;
  update public.stock_moves set status = 'posted' where id = p_id;
  return p_id;
end;
$$;

revoke all on function public.post_cash_transfer(jsonb) from public;
revoke all on function public.set_letter_progress(jsonb) from public;
revoke all on function public.void_stock_move(uuid) from public;
revoke all on function public.save_stock_return(jsonb) from public;
grant execute on function public.post_cash_transfer(jsonb), public.set_letter_progress(jsonb), public.void_stock_move(uuid), public.save_stock_return(jsonb) to authenticated;

drop policy if exists letters_admin_update on public.letters;
create policy letters_admin_update on public.letters for update
  using (public.is_admin()) with check (public.is_admin());

-- 20261214160000_survey_quotes.sql
-- Gói khảo sát, khung báo giá cho khách, rồi triển khai thành công trình.
-- Đơn giá chỉ người được cấp quyền báo giá (hoặc admin) mới đọc được.
-- Kỹ sư theo dõi công trình chỉ thấy hạng mục, không thấy đơn giá khảo sát.

alter table public.profiles
  add column if not exists can_quote boolean not null default false;

alter table public.projects
  add column if not exists summary_note text not null default '';

create sequence if not exists public.survey_code_seq;

create table if not exists public.surveys (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('KS-' || lpad(nextval('public.survey_code_seq')::text, 5, '0')),
  title text not null,
  client_name text not null,
  address text not null default '',
  status text not null default 'mo' check (status in ('mo', 'da_gui', 'dang_bao_gia', 'da_bao_gia', 'trien_khai', 'khong_lam')),
  approach_note text not null default '',
  project_id uuid references public.projects (id),
  opened_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table if not exists public.survey_assignees (
  survey_id uuid not null references public.surveys (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (survey_id, user_id)
);

create table if not exists public.survey_photos (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id) on delete cascade,
  file_url text not null,
  note text not null,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint survey_photo_note check (length(trim(note)) > 0)
);

create table if not exists public.customer_quotes (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null unique references public.surveys (id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.customer_quote_lines (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.customer_quotes (id) on delete cascade,
  sort_no int not null default 0,
  code text not null default '',
  description text not null,
  unit text not null default '',
  qty numeric not null default 0,
  rate numeric not null default 0,
  amount numeric not null default 0
);

create or replace function public.is_survey_manager()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and app_role in ('admin', 'approver')
  );
$$;

create or replace function public.can_quote()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and (app_role = 'admin' or can_quote)
  );
$$;

create or replace function public.list_survey_staff()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_survey_manager() then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', id,
      'full_name', coalesce(full_name, email, ''),
      'email', coalesce(email, ''),
      'app_role', app_role
    ) order by full_name)
    from public.profiles
  ), '[]'::jsonb);
end;
$$;

create or replace function public.open_survey(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
  new_code text;
  person uuid;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới mở được gói khảo sát.';
  end if;
  if length(trim(coalesce(p_body->>'title', ''))) = 0 or length(trim(coalesce(p_body->>'client_name', ''))) = 0 then
    raise exception 'Nhập tên gói và tên khách hàng.';
  end if;
  insert into public.surveys (title, client_name, address, opened_by)
  values (
    trim(p_body->>'title'),
    trim(p_body->>'client_name'),
    trim(coalesce(p_body->>'address', '')),
    auth.uid()
  )
  returning id, code into new_id, new_code;

  if jsonb_typeof(p_body->'assignees') = 'array' then
    for person in
      select value::uuid from jsonb_array_elements_text(p_body->'assignees') as value
    loop
      insert into public.survey_assignees (survey_id, user_id) values (new_id, person)
      on conflict do nothing;
    end loop;
  end if;
  return jsonb_build_object('id', new_id, 'code', new_code);
end;
$$;

create or replace function public.assign_survey(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  person uuid;
  current_status text;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới giao được việc khảo sát.';
  end if;
  select status into current_status from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status <> 'mo' then
    raise exception 'Chỉ giao người khi gói còn đang khảo sát.';
  end if;
  delete from public.survey_assignees where survey_id = sid;
  if jsonb_typeof(p_body->'assignees') = 'array' then
    for person in
      select value::uuid from jsonb_array_elements_text(p_body->'assignees') as value
    loop
      insert into public.survey_assignees (survey_id, user_id) values (sid, person)
      on conflict do nothing;
    end loop;
  end if;
  return jsonb_build_object('id', sid);
end;
$$;

create or replace function public.save_survey_note(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  current_status text;
begin
  select status into current_status from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status <> 'mo' then
    raise exception 'Gói đã gửi thì không sửa cách triển khai.';
  end if;
  if not public.is_survey_manager() and not exists (
    select 1 from public.survey_assignees where survey_id = sid and user_id = auth.uid()
  ) then
    raise exception 'Không được ghi gói khảo sát này.';
  end if;
  update public.surveys
  set approach_note = trim(coalesce(p_body->>'approach_note', ''))
  where id = sid;
  return jsonb_build_object('id', sid);
end;
$$;

create or replace function public.submit_survey(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_status text;
  approach text;
  photos int;
begin
  select status, approach_note into current_status, approach from public.surveys where id = p_id;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if not public.is_survey_manager() and not exists (
    select 1 from public.survey_assignees where survey_id = p_id and user_id = auth.uid()
  ) then
    raise exception 'Không được gửi gói khảo sát này.';
  end if;
  if current_status <> 'mo' then
    raise exception 'Chỉ gửi được gói đang khảo sát.';
  end if;
  select count(*) into photos from public.survey_photos where survey_id = p_id;
  if length(trim(coalesce(approach, ''))) = 0 then
    raise exception 'Chưa ghi cách thức triển khai.';
  end if;
  if photos < 1 then
    raise exception 'Chưa có ảnh khảo sát.';
  end if;
  update public.surveys set status = 'da_gui' where id = p_id;
  return jsonb_build_object('status', 'da_gui');
end;
$$;

create or replace function public.forward_survey(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_status text;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới chuyển được cho người báo giá.';
  end if;
  select status into current_status from public.surveys where id = p_id;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status <> 'da_gui' then
    raise exception 'Chỉ chuyển tiếp gói kỹ sư đã gửi.';
  end if;
  update public.surveys set status = 'dang_bao_gia' where id = p_id;
  insert into public.customer_quotes (survey_id) values (p_id)
  on conflict (survey_id) do nothing;
  return jsonb_build_object('status', 'dang_bao_gia');
end;
$$;

create or replace function public.decline_survey(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_status text;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới kết luận không làm.';
  end if;
  select status into current_status from public.surveys where id = p_id;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status = 'trien_khai' then
    raise exception 'Dự án đã triển khai.';
  end if;
  if current_status = 'khong_lam' then
    raise exception 'Gói này đã kết luận không làm.';
  end if;
  update public.surveys set status = 'khong_lam' where id = p_id;
  return jsonb_build_object('status', 'khong_lam');
end;
$$;

create or replace function public.save_customer_quote(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  qid uuid;
  current_status text;
  finish boolean := coalesce((p_body->>'finish')::boolean, false);
  line jsonb;
  sort_no int := 0;
  qty numeric;
  rate numeric;
  amount numeric;
  description text;
begin
  if not public.can_quote() then
    raise exception 'Chỉ người được phân quyền báo giá mới thấy và sửa giá.';
  end if;
  select status into current_status from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status not in ('dang_bao_gia', 'da_bao_gia') then
    raise exception 'Gói này chưa được chuyển sang báo giá.';
  end if;
  insert into public.customer_quotes (survey_id) values (sid)
  on conflict (survey_id) do update set note = public.customer_quotes.note
  returning id into qid;
  if p_body ? 'note' then
    update public.customer_quotes set note = trim(coalesce(p_body->>'note', '')) where id = qid;
  end if;
  if jsonb_typeof(p_body->'lines') <> 'array' or jsonb_array_length(p_body->'lines') = 0 then
    raise exception 'Khung báo giá chưa có hạng mục.';
  end if;
  delete from public.customer_quote_lines where quote_id = qid;
  for line in select value from jsonb_array_elements(p_body->'lines') as value
  loop
    description := trim(coalesce(line->>'description', ''));
    qty := coalesce((line->>'qty')::numeric, 0);
    rate := coalesce((line->>'rate')::numeric, 0);
    if length(description) = 0 then
      raise exception 'Hạng mục báo giá phải có tên.';
    end if;
    if qty <= 0 then
      raise exception 'Khối lượng báo giá phải lớn hơn 0.';
    end if;
    if rate < 0 then
      raise exception 'Đơn giá không âm.';
    end if;
    amount := round(qty * rate);
    sort_no := sort_no + 1;
    insert into public.customer_quote_lines (quote_id, sort_no, code, description, unit, qty, rate, amount)
    values (qid, sort_no, trim(coalesce(line->>'code', '')), description, trim(coalesce(line->>'unit', '')), qty, rate, amount);
  end loop;
  if finish then
    update public.surveys set status = 'da_bao_gia' where id = sid;
  end if;
  return jsonb_build_object('status', case when finish then 'da_bao_gia' else current_status end);
end;
$$;

create or replace function public.deploy_survey(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  project_code text := trim(coalesce(p_body->>'project_code', ''));
  current_status text;
  survey_title text;
  survey_client text;
  pid uuid;
  qid uuid;
  person uuid;
  line record;
  task_code text;
  n int := 0;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới triển khai dự án.';
  end if;
  select status, title, client_name into current_status, survey_title, survey_client
  from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status <> 'da_bao_gia' then
    raise exception 'Chỉ triển khai khi đã chốt báo giá.';
  end if;
  if length(project_code) = 0 then
    raise exception 'Nhập mã công trình khi triển khai.';
  end if;
  if exists (select 1 from public.projects where code = project_code) then
    raise exception 'Mã công trình đã tồn tại.';
  end if;
  select id into qid from public.customer_quotes where survey_id = sid;
  if qid is null or not exists (select 1 from public.customer_quote_lines where quote_id = qid) then
    raise exception 'Khung báo giá chưa có hạng mục.';
  end if;

  insert into public.projects (code, name, status, customer, summary_note)
  values (project_code, survey_title, 'Open', survey_client, '')
  returning id into pid;

  for line in
    select code, description from public.customer_quote_lines where quote_id = qid order by sort_no
  loop
    n := n + 1;
    task_code := nullif(trim(line.code), '');
    if task_code is null then
      task_code := 'HM-' || lpad(n::text, 2, '0');
    end if;
    while exists (select 1 from public.tasks where project_id = pid and code = task_code) loop
      task_code := task_code || '-' || n::text;
    end loop;
    insert into public.tasks (project_id, code, subject)
    values (pid, task_code, line.description);
  end loop;

  insert into public.project_members (project_id, user_id, member_role)
  values (pid, auth.uid(), (select case when app_role = 'admin' then 'admin' else 'approver' end from public.profiles where id = auth.uid()))
  on conflict do nothing;

  if jsonb_typeof(p_body->'engineers') = 'array' then
    for person in
      select value::uuid from jsonb_array_elements_text(p_body->'engineers') as value
    loop
      insert into public.project_members (project_id, user_id, member_role)
      values (pid, person, 'engineer')
      on conflict (project_id, user_id) do nothing;
    end loop;
  end if;

  update public.surveys set status = 'trien_khai', project_id = pid where id = sid;
  return jsonb_build_object('code', project_code);
end;
$$;

create or replace function public.set_project_summary(p_code text, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  pid uuid;
begin
  select id into pid from public.projects where code = p_code;
  if pid is null then
    raise exception 'Không tìm thấy công trình.';
  end if;
  if not public.is_project_member(pid) then
    raise exception 'Không thuộc công trình này.';
  end if;
  update public.projects set summary_note = coalesce(p_note, '') where id = pid;
end;
$$;

alter table public.surveys enable row level security;
alter table public.survey_assignees enable row level security;
alter table public.survey_photos enable row level security;
alter table public.customer_quotes enable row level security;
alter table public.customer_quote_lines enable row level security;

create or replace function public.survey_assigned(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.survey_assignees
    where survey_id = p_id and user_id = auth.uid()
  );
$$;

drop policy if exists surveys_select on public.surveys;
create policy surveys_select on public.surveys
  for select to authenticated
  using (
    public.is_survey_manager()
    or public.survey_assigned(id)
    or (public.can_quote() and surveys.status in ('dang_bao_gia', 'da_bao_gia', 'trien_khai'))
  );

drop policy if exists survey_assignees_select on public.survey_assignees;
create policy survey_assignees_select on public.survey_assignees
  for select to authenticated
  using (user_id = auth.uid() or public.is_survey_manager());

drop policy if exists survey_photos_select on public.survey_photos;
create policy survey_photos_select on public.survey_photos
  for select to authenticated
  using (exists (select 1 from public.surveys s where s.id = survey_photos.survey_id));

drop policy if exists survey_photos_insert on public.survey_photos;
create policy survey_photos_insert on public.survey_photos
  for insert to authenticated
  with check (
    exists (
      select 1 from public.surveys s
      where s.id = survey_photos.survey_id
        and s.status = 'mo'
        and (
          public.is_survey_manager()
          or exists (
            select 1 from public.survey_assignees a
            where a.survey_id = s.id and a.user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists customer_quotes_select on public.customer_quotes;
create policy customer_quotes_select on public.customer_quotes
  for select to authenticated
  using (public.can_quote());

drop policy if exists customer_quote_lines_select on public.customer_quote_lines;
create policy customer_quote_lines_select on public.customer_quote_lines
  for select to authenticated
  using (public.can_quote());

grant select on public.surveys, public.survey_assignees, public.survey_photos, public.customer_quotes, public.customer_quote_lines to authenticated;
grant insert on public.survey_photos to authenticated;
grant execute on function public.is_survey_manager() to authenticated;
grant execute on function public.survey_assigned(uuid) to authenticated;
grant execute on function public.can_quote() to authenticated;
grant execute on function public.list_survey_staff() to authenticated;
grant execute on function public.open_survey(jsonb) to authenticated;
grant execute on function public.assign_survey(jsonb) to authenticated;
grant execute on function public.save_survey_note(jsonb) to authenticated;
grant execute on function public.submit_survey(uuid) to authenticated;
grant execute on function public.forward_survey(uuid) to authenticated;
grant execute on function public.decline_survey(uuid) to authenticated;
grant execute on function public.save_customer_quote(jsonb) to authenticated;
grant execute on function public.deploy_survey(jsonb) to authenticated;
grant execute on function public.set_project_summary(text, text) to authenticated;

-- 20261214170000_site_inspection.sql
-- Vấn đề kiểm tra thực địa thuộc một gói. Ảnh gắn vào vấn đề. Dòng báo giá trỏ về vấn đề đó.

create table if not exists public.survey_findings (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id) on delete cascade,
  sort_no int not null default 0,
  title text not null,
  detail text not null default '',
  method_note text not null default '',
  created_at timestamptz not null default now(),
  constraint survey_finding_title check (length(trim(title)) > 0)
);

alter table public.survey_photos
  add column if not exists finding_id uuid references public.survey_findings (id) on delete cascade;

alter table public.customer_quote_lines
  add column if not exists finding_id uuid references public.survey_findings (id) on delete set null;

create or replace function public.submit_survey(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_status text;
  approach text;
begin
  select status, approach_note into current_status, approach from public.surveys where id = p_id;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if not public.is_survey_manager() and not exists (
    select 1 from public.survey_assignees where survey_id = p_id and user_id = auth.uid()
  ) then
    raise exception 'Không được gửi gói khảo sát này.';
  end if;
  if current_status <> 'mo' then
    raise exception 'Chỉ gửi được gói đang khảo sát.';
  end if;
  if length(trim(coalesce(approach, ''))) = 0 then
    raise exception 'Chưa ghi cách thức triển khai.';
  end if;
  if not exists (select 1 from public.survey_findings where survey_id = p_id) then
    raise exception 'Chưa có vấn đề kiểm tra thực địa.';
  end if;
  if exists (
    select 1 from public.survey_findings f
    where f.survey_id = p_id
      and not exists (select 1 from public.survey_photos p where p.finding_id = f.id)
  ) then
    raise exception 'Mỗi vấn đề phải có ít nhất một ảnh.';
  end if;
  update public.surveys set status = 'da_gui' where id = p_id;
  return jsonb_build_object('status', 'da_gui');
end;
$$;

create or replace function public.save_customer_quote(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  qid uuid;
  current_status text;
  finish boolean := coalesce((p_body->>'finish')::boolean, false);
  line jsonb;
  sort_no int := 0;
  qty numeric;
  rate numeric;
  amount numeric;
  description text;
  finding_ref uuid;
begin
  if not public.can_quote() then
    raise exception 'Chỉ người được phân quyền báo giá mới thấy và sửa giá.';
  end if;
  select status into current_status from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status not in ('dang_bao_gia', 'da_bao_gia') then
    raise exception 'Gói này chưa được chuyển sang báo giá.';
  end if;
  insert into public.customer_quotes (survey_id) values (sid)
  on conflict (survey_id) do update set note = public.customer_quotes.note
  returning id into qid;
  if p_body ? 'note' then
    update public.customer_quotes set note = trim(coalesce(p_body->>'note', '')) where id = qid;
  end if;
  if jsonb_typeof(p_body->'lines') <> 'array' or jsonb_array_length(p_body->'lines') = 0 then
    raise exception 'Khung báo giá chưa có hạng mục.';
  end if;
  delete from public.customer_quote_lines where quote_id = qid;
  for line in select value from jsonb_array_elements(p_body->'lines') as value
  loop
    description := trim(coalesce(line->>'description', ''));
    qty := coalesce((line->>'qty')::numeric, 0);
    rate := coalesce((line->>'rate')::numeric, 0);
    finding_ref := null;
    if length(trim(coalesce(line->>'finding_id', ''))) > 0 then
      finding_ref := (line->>'finding_id')::uuid;
      if not exists (select 1 from public.survey_findings where id = finding_ref and survey_id = sid) then
        raise exception 'Hạng mục giá không thuộc vấn đề của gói này.';
      end if;
    end if;
    if length(description) = 0 then
      raise exception 'Hạng mục báo giá phải có tên.';
    end if;
    if qty <= 0 then
      raise exception 'Khối lượng báo giá phải lớn hơn 0.';
    end if;
    if rate < 0 then
      raise exception 'Đơn giá không âm.';
    end if;
    if finish and rate <= 0 then
      raise exception 'Chốt báo giá thì mỗi hạng mục phải có đơn giá.';
    end if;
    amount := round(qty * rate);
    sort_no := sort_no + 1;
    insert into public.customer_quote_lines (quote_id, sort_no, code, description, unit, qty, rate, amount, finding_id)
    values (qid, sort_no, trim(coalesce(line->>'code', '')), description, trim(coalesce(line->>'unit', '')), qty, rate, amount, finding_ref);
  end loop;
  if finish then
    update public.surveys set status = 'da_bao_gia' where id = sid;
  end if;
  return jsonb_build_object('status', case when finish then 'da_bao_gia' else current_status end);
end;
$$;

create or replace function public.survey_photo_same_package()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.finding_id is null then
    raise exception 'Chọn vấn đề trước khi thêm ảnh.';
  end if;
  if not exists (
    select 1 from public.survey_findings f
    where f.id = new.finding_id and f.survey_id = new.survey_id
  ) then
    raise exception 'Ảnh không thuộc vấn đề của gói này.';
  end if;
  return new;
end;
$$;

drop trigger if exists survey_photos_same_package on public.survey_photos;
create trigger survey_photos_same_package
  before insert or update on public.survey_photos
  for each row execute function public.survey_photo_same_package();

create or replace function public.survey_roster(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.surveys where id = p_id) then
    raise exception 'Không có gói khảo sát.';
  end if;
  if not (
    public.is_survey_manager()
    or exists (select 1 from public.survey_assignees where survey_id = p_id and user_id = auth.uid())
    or (
      public.can_quote()
      and exists (
        select 1 from public.surveys
        where id = p_id and status in ('dang_bao_gia', 'da_bao_gia', 'trien_khai')
      )
    )
  ) then
    raise exception 'Không có gói khảo sát.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'full_name', coalesce(p.full_name, p.email, '')
    ) order by p.full_name)
    from public.survey_assignees a
    join public.profiles p on p.id = a.user_id
    where a.survey_id = p_id
  ), '[]'::jsonb);
end;
$$;

alter table public.survey_findings enable row level security;

drop policy if exists survey_findings_select on public.survey_findings;
create policy survey_findings_select on public.survey_findings
  for select to authenticated
  using (exists (select 1 from public.surveys s where s.id = survey_findings.survey_id));

drop policy if exists survey_findings_write on public.survey_findings;
create policy survey_findings_write on public.survey_findings
  for all to authenticated
  using (
    exists (
      select 1 from public.surveys s
      where s.id = survey_findings.survey_id
        and s.status = 'mo'
        and (
          public.is_survey_manager()
          or exists (
            select 1 from public.survey_assignees a
            where a.survey_id = s.id and a.user_id = auth.uid()
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.surveys s
      where s.id = survey_findings.survey_id
        and s.status = 'mo'
        and (
          public.is_survey_manager()
          or exists (
            select 1 from public.survey_assignees a
            where a.survey_id = s.id and a.user_id = auth.uid()
          )
        )
    )
  );

grant select, insert, update, delete on public.survey_findings to authenticated;
grant execute on function public.survey_photo_same_package() to authenticated;
grant execute on function public.survey_roster(uuid) to authenticated;
grant execute on function public.submit_survey(uuid) to authenticated;
grant execute on function public.save_customer_quote(jsonb) to authenticated;

-- 20261214180000_survey_areas.sql
-- Khu vực khảo sát, quyết định chấp thuận hoặc hủy, hạng mục triển khai mang tên khu vực.

alter table public.projects
  add column if not exists site_address text not null default '';

alter table public.surveys
  add column if not exists decision text not null default 'cho' check (decision in ('cho', 'chap_nhan', 'huy')),
  add column if not exists decision_note text not null default '';

create table if not exists public.survey_areas (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id) on delete cascade,
  sort_no int not null default 0,
  name text not null,
  created_at timestamptz not null default now(),
  constraint survey_area_name check (length(trim(name)) > 0)
);

create unique index if not exists survey_areas_name_unique
  on public.survey_areas (survey_id, lower(trim(name)));

alter table public.survey_findings
  add column if not exists area_id uuid references public.survey_areas (id) on delete cascade;

create or replace function public.submit_survey(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_status text;
  approach text;
begin
  select status, approach_note into current_status, approach from public.surveys where id = p_id;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if not public.is_survey_manager() and not exists (
    select 1 from public.survey_assignees where survey_id = p_id and user_id = auth.uid()
  ) then
    raise exception 'Không được gửi gói khảo sát này.';
  end if;
  if current_status <> 'mo' then
    raise exception 'Chỉ gửi được gói đang khảo sát.';
  end if;
  if length(trim(coalesce(approach, ''))) = 0 then
    raise exception 'Chưa ghi cách thức triển khai.';
  end if;
  if not exists (select 1 from public.survey_areas where survey_id = p_id) then
    raise exception 'Chưa chia khu vực khảo sát.';
  end if;
  if not exists (select 1 from public.survey_findings where survey_id = p_id) then
    raise exception 'Chưa có vấn đề kiểm tra thực địa.';
  end if;
  if exists (select 1 from public.survey_findings where survey_id = p_id and area_id is null) then
    raise exception 'Mỗi vấn đề phải thuộc một khu vực.';
  end if;
  if exists (
    select 1 from public.survey_areas a
    where a.survey_id = p_id
      and not exists (select 1 from public.survey_findings f where f.area_id = a.id)
  ) then
    raise exception 'Mỗi khu vực phải có ít nhất một vấn đề.';
  end if;
  if exists (
    select 1 from public.survey_findings f
    where f.survey_id = p_id
      and not exists (select 1 from public.survey_photos p where p.finding_id = f.id)
  ) then
    raise exception 'Mỗi vấn đề phải có ít nhất một ảnh.';
  end if;
  update public.surveys set status = 'da_gui' where id = p_id;
  return jsonb_build_object('status', 'da_gui');
end;
$$;

create or replace function public.reject_customer_quote(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  current_status text;
  note text := trim(coalesce(p_body->>'note', ''));
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới hủy được báo giá.';
  end if;
  select status into current_status from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status not in ('dang_bao_gia', 'da_bao_gia') then
    raise exception 'Chỉ dừng được khi đang báo giá hoặc đã chốt.';
  end if;
  if length(note) = 0 then
    raise exception 'Dừng hoặc hủy báo giá phải ghi lý do.';
  end if;
  update public.surveys
  set status = 'khong_lam', decision = 'huy', decision_note = note
  where id = sid;
  return jsonb_build_object('status', 'khong_lam');
end;
$$;

create or replace function public.deploy_survey(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  project_code text := trim(coalesce(p_body->>'project_code', ''));
  start_on date := nullif(trim(coalesce(p_body->>'expected_start', '')), '')::date;
  end_on date := nullif(trim(coalesce(p_body->>'expected_end', '')), '')::date;
  current_status text;
  survey_title text;
  survey_client text;
  survey_address text;
  pid uuid;
  qid uuid;
  person uuid;
  line record;
  task_code text;
  task_name text;
  n int := 0;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới triển khai dự án.';
  end if;
  select status, title, client_name, address into current_status, survey_title, survey_client, survey_address
  from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status <> 'da_bao_gia' then
    raise exception 'Chỉ triển khai khi đã chốt báo giá.';
  end if;
  if length(project_code) = 0 then
    raise exception 'Nhập mã công trình khi triển khai.';
  end if;
  if start_on is not null and end_on is not null and end_on < start_on then
    raise exception 'Ngày kết thúc không trước ngày bắt đầu.';
  end if;
  if exists (select 1 from public.projects where code = project_code) then
    raise exception 'Mã công trình đã tồn tại.';
  end if;
  if jsonb_typeof(p_body->'engineers') <> 'array' or jsonb_array_length(p_body->'engineers') = 0 then
    raise exception 'Chọn ít nhất một người theo dõi công trình.';
  end if;
  select id into qid from public.customer_quotes where survey_id = sid;
  if qid is null or not exists (select 1 from public.customer_quote_lines where quote_id = qid) then
    raise exception 'Khung báo giá chưa có hạng mục.';
  end if;

  insert into public.projects (code, name, status, customer, summary_note, expected_start_date, expected_end_date, site_address)
  values (project_code, survey_title, 'Open', survey_client, '', start_on, end_on, coalesce(survey_address, ''))
  returning id into pid;

  for line in
    select l.code, l.description, coalesce(a.name, '') as area_name
    from public.customer_quote_lines l
    left join public.survey_findings f on f.id = l.finding_id
    left join public.survey_areas a on a.id = f.area_id
    where l.quote_id = qid
    order by l.sort_no
  loop
    n := n + 1;
    task_code := nullif(trim(line.code), '');
    if task_code is null then
      task_code := 'HM-' || lpad(n::text, 2, '0');
    end if;
    while exists (select 1 from public.tasks where project_id = pid and code = task_code) loop
      task_code := task_code || '-' || n::text;
    end loop;
    task_name := case when length(trim(line.area_name)) > 0 then trim(line.area_name) || ' — ' || line.description else line.description end;
    insert into public.tasks (project_id, code, subject)
    values (pid, task_code, task_name);
  end loop;

  insert into public.project_members (project_id, user_id, member_role)
  values (pid, auth.uid(), (select case when app_role = 'admin' then 'admin' else 'approver' end from public.profiles where id = auth.uid()))
  on conflict do nothing;

  if jsonb_typeof(p_body->'engineers') = 'array' then
    for person in
      select value::uuid from jsonb_array_elements_text(p_body->'engineers') as value
    loop
      insert into public.project_members (project_id, user_id, member_role)
      values (pid, person, 'engineer')
      on conflict (project_id, user_id) do nothing;
    end loop;
  end if;

  update public.surveys
  set status = 'trien_khai', project_id = pid, decision = 'chap_nhan', decision_note = ''
  where id = sid;
  return jsonb_build_object('code', project_code);
end;
$$;

alter table public.survey_areas enable row level security;

drop policy if exists survey_areas_select on public.survey_areas;
create policy survey_areas_select on public.survey_areas
  for select to authenticated
  using (exists (select 1 from public.surveys s where s.id = survey_areas.survey_id));

drop policy if exists survey_areas_write on public.survey_areas;
create policy survey_areas_write on public.survey_areas
  for all to authenticated
  using (
    exists (
      select 1 from public.surveys s
      where s.id = survey_areas.survey_id
        and s.status = 'mo'
        and (
          public.is_survey_manager()
          or exists (
            select 1 from public.survey_assignees a
            where a.survey_id = s.id and a.user_id = auth.uid()
          )
        )
    )
  )
  with check (
    exists (
      select 1 from public.surveys s
      where s.id = survey_areas.survey_id
        and s.status = 'mo'
        and (
          public.is_survey_manager()
          or exists (
            select 1 from public.survey_assignees a
            where a.survey_id = s.id and a.user_id = auth.uid()
          )
        )
    )
  );

grant select, insert, update, delete on public.survey_areas to authenticated;
grant execute on function public.submit_survey(uuid) to authenticated;
grant execute on function public.reject_customer_quote(jsonb) to authenticated;
grant execute on function public.deploy_survey(jsonb) to authenticated;

create or replace function public.decline_survey(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  current_status text;
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới kết luận không làm.';
  end if;
  select status into current_status from public.surveys where id = p_id;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status not in ('mo', 'da_gui') then
    raise exception 'Đã chuyển báo giá thì phải ghi lý do để dừng.';
  end if;
  update public.surveys
  set status = 'khong_lam', decision_note = 'Không làm trước khi báo giá.'
  where id = p_id;
  return jsonb_build_object('status', 'khong_lam');
end;
$$;

create or replace function public.save_customer_quote(p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid := (p_body->>'id')::uuid;
  qid uuid;
  current_status text;
  finish boolean := coalesce((p_body->>'finish')::boolean, false);
  line jsonb;
  sort_no int := 0;
  qty numeric;
  rate numeric;
  amount numeric;
  description text;
  unit_name text;
  finding_ref uuid;
begin
  if not public.can_quote() then
    raise exception 'Chỉ người được phân quyền báo giá mới thấy và sửa giá.';
  end if;
  select status into current_status from public.surveys where id = sid;
  if current_status is null then
    raise exception 'Không có gói khảo sát.';
  end if;
  if current_status in ('da_bao_gia', 'trien_khai') then
    raise exception 'Báo giá đã chốt thì không sửa khung giá.';
  end if;
  if current_status <> 'dang_bao_gia' then
    raise exception 'Gói này chưa được chuyển sang báo giá.';
  end if;
  insert into public.customer_quotes (survey_id) values (sid)
  on conflict (survey_id) do update set note = public.customer_quotes.note
  returning id into qid;
  if p_body ? 'note' then
    update public.customer_quotes set note = trim(coalesce(p_body->>'note', '')) where id = qid;
  end if;
  if jsonb_typeof(p_body->'lines') <> 'array' or jsonb_array_length(p_body->'lines') = 0 then
    raise exception 'Khung báo giá chưa có hạng mục.';
  end if;
  delete from public.customer_quote_lines where quote_id = qid;
  for line in select value from jsonb_array_elements(p_body->'lines') as value
  loop
    description := trim(coalesce(line->>'description', ''));
    unit_name := trim(coalesce(line->>'unit', ''));
    qty := coalesce((line->>'qty')::numeric, 0);
    rate := coalesce((line->>'rate')::numeric, 0);
    finding_ref := null;
    if length(trim(coalesce(line->>'finding_id', ''))) > 0 then
      finding_ref := (line->>'finding_id')::uuid;
      if not exists (select 1 from public.survey_findings where id = finding_ref and survey_id = sid) then
        raise exception 'Hạng mục giá không thuộc vấn đề của gói này.';
      end if;
    end if;
    if length(description) = 0 then
      raise exception 'Hạng mục báo giá phải có tên.';
    end if;
    if qty <= 0 then
      raise exception 'Khối lượng báo giá phải lớn hơn 0.';
    end if;
    if rate < 0 then
      raise exception 'Đơn giá không âm.';
    end if;
    if finish and length(unit_name) = 0 then
      raise exception 'Chốt báo giá thì mỗi hạng mục phải có đơn vị.';
    end if;
    if finish and rate <= 0 then
      raise exception 'Chốt báo giá thì mỗi hạng mục phải có đơn giá.';
    end if;
    amount := round(qty * rate);
    sort_no := sort_no + 1;
    insert into public.customer_quote_lines (quote_id, sort_no, code, description, unit, qty, rate, amount, finding_id)
    values (qid, sort_no, trim(coalesce(line->>'code', '')), description, unit_name, qty, rate, amount, finding_ref);
  end loop;
  if finish then
    update public.surveys set status = 'da_bao_gia' where id = sid;
  end if;
  return jsonb_build_object('status', case when finish then 'da_bao_gia' else current_status end);
end;
$$;

drop policy if exists survey_photos_delete on public.survey_photos;
create policy survey_photos_delete on public.survey_photos
  for delete to authenticated
  using (
    exists (
      select 1 from public.surveys s
      where s.id = survey_photos.survey_id
        and s.status = 'mo'
        and (
          public.is_survey_manager()
          or exists (
            select 1 from public.survey_assignees a
            where a.survey_id = s.id and a.user_id = auth.uid()
          )
        )
    )
  );

grant delete on public.survey_photos to authenticated;
grant execute on function public.decline_survey(uuid) to authenticated;
grant execute on function public.save_customer_quote(jsonb) to authenticated;

-- 20261214190000_duties.sql
-- Ô chức năng trên từng người: thi công, kiểm soát, quản lý, báo giá, kế toán, nhân sự.
-- Admin luôn có mọi ô. Quỹ văn phòng vẫn chỉ admin ghi.

alter table public.profiles
  add column if not exists duties text[] not null default '{}';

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
      and (app_role = 'admin' or p_duty = any (coalesce(duties, '{}')))
  );
$$;

update public.profiles
set duties = array['thi_cong', 'kiem_soat', 'quan_ly', 'bao_gia', 'ke_toan', 'nhan_su']::text[]
where app_role = 'admin' and cardinality(duties) = 0;

update public.profiles
set duties = array['thi_cong', 'kiem_soat', 'quan_ly']::text[] || case when can_quote then array['bao_gia']::text[] else '{}'::text[] end
where app_role = 'approver' and cardinality(duties) = 0;

update public.profiles
set duties = array['thi_cong']::text[] || case when can_quote then array['bao_gia']::text[] else '{}'::text[] end
where app_role = 'engineer' and cardinality(duties) = 0;

update public.profiles p
set duties = (
  select array(select distinct unnest(p.duties || array['kiem_soat']::text[]))
)
where exists (
  select 1 from public.project_members m
  where m.user_id = p.id and m.member_role in ('approver', 'admin')
) and not ('kiem_soat' = any (p.duties));

create or replace function public.is_survey_manager()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_duty('quan_ly');
$$;

create or replace function public.can_quote()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_duty('bao_gia') or exists (
    select 1 from public.profiles
    where id = auth.uid() and (app_role = 'admin' or can_quote)
  );
$$;

do $$
declare
  rec record;
  def text;
begin
  for rec in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosrc like '%Chỉ admin mới ghi%'
  loop
    def := pg_get_functiondef(rec.oid);
    def := regexp_replace(def,
      'if not public\.is_admin\(\) then\s+raise exception ''Chỉ admin mới ghi sổ quỹ\.'';\s+end if;',
      'if not public.has_duty(''ke_toan'') then raise exception ''Bạn không có quyền kế toán.''; end if; if coalesce(p_body->>''book'', '''') = ''van_phong'' and not public.is_admin() then raise exception ''Quỹ văn phòng chỉ admin ghi.''; end if;',
      'g');
    def := regexp_replace(def,
      'if not public\.is_admin\(\) then\s+raise exception ''Chỉ admin mới ghi kho\.'';\s+end if;',
      'if not public.has_duty(''quan_ly'') then raise exception ''Bạn không có quyền quản lý.''; end if;',
      'g');
    def := regexp_replace(def,
      'if not public\.is_admin\(\) then\s+raise exception ''Chỉ admin mới ghi sổ công văn\.'';\s+end if;',
      'if not public.has_duty(''quan_ly'') then raise exception ''Bạn không có quyền quản lý.''; end if;',
      'g');
    execute def;
  end loop;
end $$;

do $$
declare
  def text;
begin
  select pg_get_functiondef('public.decide_measurement(uuid, text, text)'::regprocedure) into def;
  if def is not null and position('has_duty' in def) = 0 then
    def := replace(def,
      'select public.is_admin() or exists (',
      'select public.is_admin() or (public.has_duty(''kiem_soat'') and public.is_project_member(rec.project_id)) or exists (');
    execute def;
  end if;
exception
  when undefined_function then
    null;
end $$;

drop policy if exists projects_select_duty on public.projects;
drop policy if exists projects_insert_duty on public.projects;
drop policy if exists projects_update_duty on public.projects;
drop policy if exists tasks_select_duty on public.tasks;
drop policy if exists tasks_write_duty on public.tasks;
drop policy if exists tasks_update_duty on public.tasks;
drop policy if exists tasks_delete_duty on public.tasks;
drop policy if exists boq_select_duty on public.boq_items;
drop policy if exists boq_write_duty on public.boq_items;
drop policy if exists profiles_select_hr on public.profiles;
drop policy if exists profiles_update_hr on public.profiles;
drop policy if exists members_select_hr on public.project_members;
drop policy if exists members_write_hr on public.project_members;
drop policy if exists boq_headers_duty on public.boq_headers;
drop policy if exists packages_duty on public.work_packages;
drop policy if exists subs_duty on public.subcontractors;
drop policy if exists orders_duty on public.work_orders;
drop policy if exists order_lines_duty on public.work_order_lines;
drop policy if exists changes_duty on public.scope_changes;
drop policy if exists payment_cert_duty on public.payment_certificates;
drop policy if exists payment_line_duty on public.payment_lines;
drop policy if exists locations_duty on public.stock_locations;
drop policy if exists items_duty on public.stock_items;
drop policy if exists suppliers_duty on public.suppliers;
drop policy if exists prices_duty on public.material_prices;
drop policy if exists uses_duty on public.material_uses;
drop policy if exists quotes_duty on public.quotations;
drop policy if exists letters_duty on public.letters;
drop policy if exists crews_duty on public.crews;
drop policy if exists crew_jobs_duty on public.crew_jobs;
drop policy if exists equipment_duty on public.equipment;
drop policy if exists workers_duty on public.workers;

create policy projects_select_duty on public.projects
  for select to authenticated
  using (public.has_duty('quan_ly') or public.has_duty('ke_toan') or public.has_duty('kiem_soat'));
create policy projects_insert_duty on public.projects
  for insert to authenticated
  with check (public.has_duty('quan_ly'));
create policy projects_update_duty on public.projects
  for update to authenticated
  using (public.has_duty('quan_ly'))
  with check (public.has_duty('quan_ly'));

create policy tasks_select_duty on public.tasks for select to authenticated using (public.has_duty('quan_ly'));
create policy tasks_write_duty on public.tasks for insert to authenticated with check (public.has_duty('quan_ly'));
create policy tasks_update_duty on public.tasks for update to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy tasks_delete_duty on public.tasks for delete to authenticated using (public.has_duty('quan_ly'));
create policy boq_select_duty on public.boq_items for select to authenticated using (public.has_duty('quan_ly'));
create policy boq_write_duty on public.boq_items for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));

create policy profiles_select_hr on public.profiles for select to authenticated using (public.has_duty('nhan_su'));
create policy profiles_update_hr on public.profiles
  for update to authenticated
  using (public.has_duty('nhan_su') and id <> auth.uid() and app_role <> 'admin')
  with check (public.has_duty('nhan_su') and id <> auth.uid() and app_role <> 'admin');
create policy members_select_hr on public.project_members for select to authenticated using (public.has_duty('nhan_su') or public.has_duty('quan_ly'));
create policy members_write_hr on public.project_members for all to authenticated using (public.has_duty('nhan_su')) with check (public.has_duty('nhan_su'));

create policy boq_headers_duty on public.boq_headers for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy packages_duty on public.work_packages for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy subs_duty on public.subcontractors for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy orders_duty on public.work_orders for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy order_lines_duty on public.work_order_lines for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy changes_duty on public.scope_changes for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy payment_cert_duty on public.payment_certificates for all to authenticated using (public.has_duty('ke_toan')) with check (public.has_duty('ke_toan'));
create policy payment_line_duty on public.payment_lines for all to authenticated using (public.has_duty('ke_toan')) with check (public.has_duty('ke_toan'));
create policy locations_duty on public.stock_locations for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy items_duty on public.stock_items for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy suppliers_duty on public.suppliers for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy prices_duty on public.material_prices for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy uses_duty on public.material_uses for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy quotes_duty on public.quotations for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy letters_duty on public.letters for all to authenticated using (public.has_duty('quan_ly')) with check (public.has_duty('quan_ly'));
create policy crews_duty on public.crews for all to authenticated using (public.has_duty('kiem_soat')) with check (public.has_duty('kiem_soat'));
create policy crew_jobs_duty on public.crew_jobs for all to authenticated using (public.has_duty('kiem_soat')) with check (public.has_duty('kiem_soat'));
create policy equipment_duty on public.equipment for all to authenticated using (public.has_duty('kiem_soat')) with check (public.has_duty('kiem_soat'));
create policy workers_duty on public.workers for all to authenticated using (public.has_duty('kiem_soat')) with check (public.has_duty('kiem_soat'));

grant execute on function public.has_duty(text) to authenticated;

-- 20261214200000_duty_rules.sql
-- Chuẩn hóa: duyệt phiếu chỉ bằng ô Kiểm soát trên công trình được vào.
-- Các giá trị ô chỉ được nằm trong danh sách đã công bố.

alter table public.profiles drop constraint if exists profiles_duties_known;
alter table public.profiles add constraint profiles_duties_known
  check (duties <@ array['thi_cong', 'kiem_soat', 'quan_ly', 'bao_gia', 'ke_toan', 'nhan_su']::text[]);

update public.profiles p
set duties = (
  select array(select distinct unnest(coalesce(p.duties, '{}') || array['kiem_soat']::text[]))
)
where exists (
  select 1 from public.project_members m
  where m.user_id = p.id and m.member_role in ('approver', 'admin')
) and not ('kiem_soat' = any (coalesce(p.duties, '{}')));

create or replace function public.decide_measurement(
  p_id uuid,
  p_action text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.measurements%rowtype;
  actor uuid := auth.uid();
  can_decide boolean := false;
  chain int := 1;
  next_level int;
  final_step boolean;
begin
  if actor is null then
    raise exception 'Phiên đăng nhập đã hết.';
  end if;

  select * into rec from public.measurements where id = p_id;
  if not found then
    raise exception 'Không tìm thấy phiếu.';
  end if;
  if rec.approval_status <> 'Pending Approval' then
    raise exception 'Phiếu không ở hàng chờ duyệt.';
  end if;

  select public.is_admin() or (
    public.has_duty('kiem_soat') and public.is_project_member(rec.project_id)
  ) into can_decide;

  if not can_decide then
    raise exception 'Bạn không có quyền duyệt phiếu này.';
  end if;

  select greatest(coalesce(approval_chain_length, 1), 1)
    into chain
  from public.app_settings
  where id = 1;
  if chain is null or chain < 1 then
    chain := 1;
  end if;

  if p_action = 'reject' then
    if coalesce(btrim(p_reason), '') = '' then
      raise exception 'Cần lý do từ chối.';
    end if;
    update public.measurements
      set approval_status = 'Rejected',
          reject_reason = btrim(p_reason),
          approved_by = actor,
          approved_at = now(),
          approval_level = 0,
          certified = false
      where id = p_id
      returning * into rec;
  elsif p_action = 'approve' then
    if chain > 1 and rec.approval_level > 0 and rec.approved_by = actor then
      raise exception 'Cấp trước do bạn duyệt. Cấp này cần một người khác.';
    end if;
    next_level := rec.approval_level + 1;
    final_step := next_level >= chain;
    if not final_step then
      update public.measurements
        set approval_level = next_level,
            approved_by = actor,
            approved_at = now()
        where id = p_id
        returning * into rec;
    else
      update public.measurements
        set approval_status = 'Approved',
            approval_level = next_level,
            certified = (rec.entry_kind = 'nghiem_thu'),
            approved_by = actor,
            approved_at = now()
        where id = p_id
        returning * into rec;
    end if;
  else
    raise exception 'Thao tác duyệt không hợp lệ.';
  end if;

  return jsonb_build_object(
    'measurement_book', rec.slip_code,
    'approval_status', rec.approval_status,
    'approval_level', rec.approval_level,
    'approval_levels', chain,
    'awaiting_next_level', case when rec.approval_status = 'Pending Approval' then 1 else 0 end,
    'certified', case when rec.certified then 1 else 0 end,
    'entry_kind', rec.entry_kind,
    'ledger', case when rec.entry_kind = 'nghiem_thu' then 'accepted' else 'executed' end,
    'project', rec.project_id,
    'measured_total', rec.quantity
  );
end;
$$;

grant execute on function public.decide_measurement(uuid, text, text) to authenticated;

-- 20261214210000_survey_policy_recursion.sql
-- surveys_select đọc survey_assignees, còn survey_assignees_select lại đọc surveys.
-- Hai chính sách gọi lẫn nhau nên Postgres báo infinite recursion.
-- Hàm security definer đọc người được giao mà không chạy lại chính sách.

create or replace function public.survey_assigned(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.survey_assignees
    where survey_id = p_id and user_id = auth.uid()
  );
$$;

drop policy if exists surveys_select on public.surveys;
create policy surveys_select on public.surveys
  for select to authenticated
  using (
    public.is_survey_manager()
    or public.survey_assigned(id)
    or (public.can_quote() and status in ('dang_bao_gia', 'da_bao_gia', 'trien_khai'))
  );

drop policy if exists survey_assignees_select on public.survey_assignees;
create policy survey_assignees_select on public.survey_assignees
  for select to authenticated
  using (user_id = auth.uid() or public.is_survey_manager());

grant execute on function public.survey_assigned(uuid) to authenticated;

-- 20261215190000_schedule_field.sql
-- Kỹ sư được vào công trình thì cập nhật được ngày thực tế của hạng mục.
-- Kế hoạch ngày vẫn do quản lý ghi. Chạy file này trên project uaxdbaeyhqcyllksrfiu.

drop policy if exists tasks_update_field on public.tasks;
create policy tasks_update_field on public.tasks
  for update to authenticated
  using (public.has_duty('thi_cong') and public.is_project_member(project_id))
  with check (public.has_duty('thi_cong') and public.is_project_member(project_id));

-- 20261215193000_attendance_hours.sql
-- Chấm công: giờ vào, giờ ra. Ca chuẩn 07:30–17:00, trừ 90 phút nghỉ, 8 giờ.
-- Tăng ca và đi muộn tính trên ứng dụng. Người kiểm soát xác nhận dòng.
-- Chạy sau các file duties, trên project uaxdbaeyhqcyllksrfiu.

alter table public.attendance add column if not exists start_time time;
alter table public.attendance add column if not exists end_time time;
alter table public.attendance add column if not exists checked_by uuid references auth.users (id) on delete set null;
alter table public.attendance add column if not exists checked_at timestamptz;

-- 20261215200000_project_scope.sql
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

-- 20261215210000_my_profile.sql
-- Người đăng nhập sửa họ tên và ảnh đại diện của chính mình.
-- Không sửa được quyền, email hay công trình từ hàm này.
-- Chạy trên project uaxdbaeyhqcyllksrfiu.

alter table public.profiles add column if not exists avatar_url text;

create or replace function public.save_my_profile(p_name text, p_avatar text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  display_name text := trim(coalesce(p_name, ''));
  avatar text := nullif(trim(coalesce(p_avatar, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Chưa đăng nhập.';
  end if;
  if char_length(display_name) < 2 or char_length(display_name) > 80 then
    raise exception 'Họ tên từ 2 đến 80 ký tự.';
  end if;
  if avatar is not null and (char_length(avatar) > 500 or avatar !~ '^https?://') then
    raise exception 'Ảnh đại diện không hợp lệ.';
  end if;
  update public.profiles
  set full_name = display_name,
      avatar_url = avatar
  where id = auth.uid();
end;
$$;

grant execute on function public.save_my_profile(text, text) to authenticated;

-- 20261215220000_my_attendance.sql
-- Người đăng nhập đọc được giờ công của hồ sơ đã gắn với chính mình,
-- kể cả khi chưa là thành viên công trình đó.

drop policy if exists attendance_read_own on public.attendance;
create policy attendance_read_own on public.attendance
  for select to authenticated
  using (
    exists (
      select 1 from public.workers
      where workers.id = attendance.worker_id
        and workers.profile_id = auth.uid()
    )
  );

-- 20261215230000_directory.sql
-- Kho khách hàng và cách mở dự án.
-- Chạy file này trên Supabase sau các migration trước đó.

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  tax_code text,
  address text,
  note text,
  created_at timestamptz not null default now(),
  constraint customers_name check (length(trim(name)) > 0)
);

alter table public.workers
  add column if not exists kind text not null default 'nhan_cong';

alter table public.workers
  drop constraint if exists workers_kind;

alter table public.workers
  add constraint workers_kind check (kind in ('nhan_cong', 'ky_su'));

alter table public.projects
  add column if not exists customer_id uuid references public.customers (id) on delete set null,
  add column if not exists lead_id uuid references public.profiles (id) on delete set null,
  add column if not exists gate text not null default 'da_valid',
  add column if not exists validated_on date,
  add column if not exists requirement text not null default '',
  add column if not exists proposal text not null default '',
  add column if not exists caution text not null default '';

alter table public.projects drop constraint if exists projects_gate;
alter table public.projects
  add constraint projects_gate check (gate in ('thuc_dia', 'cho_valid', 'da_valid'));

create table if not exists public.project_heads (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  sort_no int not null default 0,
  title text not null,
  detail text not null default '',
  requirement text not null default '',
  proposal text not null default '',
  caution text not null default '',
  created_at timestamptz not null default now(),
  constraint project_heads_title check (length(trim(title)) > 0)
);

alter table public.customers enable row level security;
alter table public.project_heads enable row level security;

drop policy if exists customers_read on public.customers;
create policy customers_read on public.customers for select to authenticated using (true);
drop policy if exists customers_write on public.customers;
create policy customers_write on public.customers for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists project_heads_read on public.project_heads;
create policy project_heads_read on public.project_heads
  for select to authenticated using (public.is_project_member(project_id));
drop policy if exists project_heads_write on public.project_heads;
create policy project_heads_write on public.project_heads
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.attach_survey_project(p_survey uuid, p_project uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_survey_manager() then
    raise exception 'Chỉ quản lý mới gắn gói thực địa vào dự án.';
  end if;
  if not exists (select 1 from public.surveys where id = p_survey) then
    raise exception 'Không có gói thực địa.';
  end if;
  if not exists (select 1 from public.projects where id = p_project) then
    raise exception 'Không có dự án.';
  end if;
  update public.surveys set project_id = p_project where id = p_survey;
end;
$$;

grant execute on function public.attach_survey_project(uuid, uuid) to authenticated;

-- 20261215240000_site_day_tasks.sql
-- Kỹ sư thi công được thêm hạng mục trên công trình mình được vào.
-- Ngày kế hoạch vẫn do quản lý sửa. Chạy file này trên project uaxdbaeyhqcyllksrfiu.

drop policy if exists tasks_insert_field on public.tasks;
create policy tasks_insert_field on public.tasks
  for insert to authenticated
  with check (public.has_duty('thi_cong') and public.is_project_member(project_id));

-- 20261215250000_client_quotes.sql
-- Báo giá gửi khách theo mẫu 3 sheet: bìa, tổng hợp, chi tiết.
-- Chạy file này trên project uaxdbaeyhqcyllksrfiu.

create table if not exists public.client_quotes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  code text not null,
  title text not null,
  quote_date date,
  cover jsonb not null default '{}'::jsonb,
  indirect jsonb not null default '{}'::jsonb,
  lines jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (project_id, code)
);

alter table public.client_quotes enable row level security;

drop policy if exists client_quotes_admin on public.client_quotes;
create policy client_quotes_admin on public.client_quotes
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 20261215260000_attendance_shifts.sql
-- Một người có thể có nhiều ca trong một ngày, miễn là giờ không chồng nhau.
-- Chạy trên project uaxdbaeyhqcyllksrfiu sau các file chấm công trước.

alter table public.attendance
  drop constraint if exists attendance_worker_id_project_id_work_date_key;

-- 20261215270000_directory_note.sql
-- Mô tả ngắn cho nhà thầu, nhà cung cấp và nhân sự trong kho dữ liệu.
-- Khách hàng đã có cột note. Chạy trên project uaxdbaeyhqcyllksrfiu.

alter table public.subcontractors add column if not exists note text;
alter table public.suppliers add column if not exists note text;
alter table public.workers add column if not exists note text;

-- 20261215280000_project_staff.sql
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

-- 20261215290000_directory_create.sql
-- Quản lý thêm được khách hàng và công nhân ngay khi tạo hoặc sửa dự án.
-- Chạy file này trên Supabase sau các migration trước.

drop policy if exists customers_insert_office on public.customers;
create policy customers_insert_office on public.customers
  for insert to authenticated
  with check (public.is_admin() or public.has_duty('quan_ly'));

drop policy if exists workers_insert_office on public.workers;
create policy workers_insert_office on public.workers
  for insert to authenticated
  with check (public.is_admin() or public.has_duty('quan_ly'));

-- 20261215300000_speed_indexes.sql
-- Speed up the screens that filter attendance and tasks by project or person.

create index if not exists attendance_project_date_idx
  on public.attendance (project_id, work_date desc);

create index if not exists attendance_worker_date_idx
  on public.attendance (worker_id, work_date desc);

create index if not exists tasks_project_id_idx
  on public.tasks (project_id);
