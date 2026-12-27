-- Chỉ mục cho các truy vấn tháng, lương, quỹ và cổng.
-- Dán một lần trên Supabase đang dùng. Chạy lại cũng được.
-- Không khóa quyền. Không đụng file lock-access.

do $$
begin
  if to_regclass('public.staff_claims') is not null then
    execute 'create index if not exists staff_claims_date_worker_idx on public.staff_claims (work_date, worker_id)';
    execute 'create index if not exists staff_claims_status_date_idx on public.staff_claims (status, work_date)';
  end if;
  if to_regclass('public.pay_term_history') is not null then
    execute 'create index if not exists pay_term_history_worker_on_idx on public.pay_term_history (worker_id, effective_on desc)';
  end if;
  if to_regclass('public.pay_month_inputs') is not null then
    execute 'create index if not exists pay_month_inputs_period_idx on public.pay_month_inputs (period)';
  end if;
  if to_regclass('public.cash_entries') is not null then
    execute 'create index if not exists cash_entries_book_date_idx on public.cash_entries (book_id, book_date desc)';
  end if;
  if to_regclass('public.attendance') is not null then
    execute 'create index if not exists attendance_work_date_idx on public.attendance (work_date, project_id)';
  end if;
  if to_regclass('public.machine_papers') is not null then
    execute 'create index if not exists machine_papers_equipment_idx on public.machine_papers (equipment_id)';
  end if;
  if to_regclass('public.worker_safety') is not null then
    execute 'create index if not exists worker_safety_worker_idx on public.worker_safety (worker_id)';
  end if;
end $$;
