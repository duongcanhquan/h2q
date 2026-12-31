-- Dán toàn bộ file này vào Supabase SQL Editor rồi chạy.
-- Thêm lý do sai số vị trí quá lớn khi chấm công.

alter table public.staff_gps_fails drop constraint if exists staff_gps_fails_reason_check;
alter table public.staff_gps_fails
  add constraint staff_gps_fails_reason_check
  check (reason in ('tu_choi', 'het_gio', 'khong_bat', 'sai_so', 'khong_ho_tro', 'khong_gui'));
