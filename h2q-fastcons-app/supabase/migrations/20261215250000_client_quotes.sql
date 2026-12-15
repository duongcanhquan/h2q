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
