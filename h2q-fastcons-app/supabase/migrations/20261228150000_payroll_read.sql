-- Mở quyền đọc cho người tính lương, chốt lương và kế toán trên mọi bảng màn Lương cần.
-- Cho nhân sự và kế toán trưởng bấm Tính lương như ứng dụng cho phép. Họ không khóa được kỳ.
-- Chạy sau 20261228101000_run_leave_requests.sql.

create or replace function public.can_read_payroll()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
    or public.has_duty('nhan_su')
    or public.has_duty('ke_toan')
    or public.has_duty('ke_toan_truong')
    or public.has_duty('tinh_luong')
    or public.has_duty('chot_luong');
$$;

grant execute on function public.can_read_payroll() to authenticated;

drop policy if exists workers_payroll_read on public.workers;
create policy workers_payroll_read on public.workers for select to authenticated
  using (public.can_read_payroll());

drop policy if exists pay_terms_read on public.pay_terms;
create policy pay_terms_read on public.pay_terms for select to authenticated
  using (public.can_read_payroll());

drop policy if exists pay_adjustments_read on public.pay_adjustments;
create policy pay_adjustments_read on public.pay_adjustments for select to authenticated
  using (public.can_read_payroll());

drop policy if exists pay_posts_read on public.pay_posts;
create policy pay_posts_read on public.pay_posts for select to authenticated
  using (public.can_read_payroll());

drop policy if exists attendance_payroll on public.attendance;
create policy attendance_payroll on public.attendance for select to authenticated
  using (public.can_read_payroll());

drop policy if exists pay_month_inputs_read on public.pay_month_inputs;
create policy pay_month_inputs_read on public.pay_month_inputs for select to authenticated
  using (public.can_read_payroll());

drop policy if exists staff_claims_payroll_read on public.staff_claims;
create policy staff_claims_payroll_read on public.staff_claims for select to authenticated
  using (public.can_read_payroll());

drop policy if exists comp_rest_payroll_read on public.comp_rest;
create policy comp_rest_payroll_read on public.comp_rest for select to authenticated
  using (public.can_read_payroll());

drop policy if exists leave_requests_payroll_read on public.leave_requests;
create policy leave_requests_payroll_read on public.leave_requests for select to authenticated
  using (public.can_read_payroll());

drop policy if exists pay_runs_write on public.pay_runs;
create policy pay_runs_write on public.pay_runs for all to authenticated
  using (
    public.is_admin() or public.has_duty('tinh_luong') or public.has_duty('chot_luong')
    or ((public.has_duty('nhan_su') or public.has_duty('ke_toan_truong')) and locked = false)
  )
  with check (
    public.is_admin() or public.has_duty('tinh_luong') or public.has_duty('chot_luong')
    or ((public.has_duty('nhan_su') or public.has_duty('ke_toan_truong')) and locked = false)
  );
