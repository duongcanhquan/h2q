-- Chạy thêm nếu đã chạy file chấm nhân viên trước đó.
-- Cho người đăng nhập đọc đúng hồ sơ công gắn với tài khoản của mình,
-- để tự chấm công không bị chặn khi không đọc được danh sách nhân sự.

drop policy if exists workers_read_own on public.workers;
create policy workers_read_own on public.workers
  for select to authenticated
  using (profile_id = auth.uid());
