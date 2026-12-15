-- Một người có thể có nhiều ca trong một ngày, miễn là giờ không chồng nhau.
-- Chạy trên project uaxdbaeyhqcyllksrfiu sau các file chấm công trước.

alter table public.attendance
  drop constraint if exists attendance_worker_id_project_id_work_date_key;
