-- Chấm công: giờ vào, giờ ra. Ca chuẩn 07:30–17:00, trừ 90 phút nghỉ, 8 giờ.
-- Tăng ca và đi muộn tính trên ứng dụng. Người kiểm soát xác nhận dòng.
-- Chạy sau các file duties, trên project uaxdbaeyhqcyllksrfiu.

alter table public.attendance add column if not exists start_time time;
alter table public.attendance add column if not exists end_time time;
alter table public.attendance add column if not exists checked_by uuid references auth.users (id) on delete set null;
alter table public.attendance add column if not exists checked_at timestamptz;
