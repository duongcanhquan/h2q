-- Hồ sơ nhân sự: ngày sinh, người liên hệ, giấy an toàn.
-- Chạy sau file lương, trên project uaxdbaeyhqcyllksrfiu.

alter table public.pay_terms add column if not exists born_on date;
alter table public.pay_terms add column if not exists address text;
alter table public.pay_terms add column if not exists emergency_name text;
alter table public.pay_terms add column if not exists emergency_phone text;

create table if not exists public.worker_safety (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers (id) on delete cascade,
  title text not null,
  issued_on date,
  expires_on date,
  note text,
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on public.worker_safety to authenticated;
alter table public.worker_safety enable row level security;

drop policy if exists worker_safety_read on public.worker_safety;
create policy worker_safety_read on public.worker_safety for select to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('ke_toan') or public.has_duty('ke_toan_truong'));
drop policy if exists worker_safety_write on public.worker_safety;
create policy worker_safety_write on public.worker_safety for all to authenticated
  using (public.has_duty('nhan_su') or public.has_duty('ke_toan_truong'))
  with check (public.has_duty('nhan_su') or public.has_duty('ke_toan_truong'));
