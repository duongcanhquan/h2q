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
