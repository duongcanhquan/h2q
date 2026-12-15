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
