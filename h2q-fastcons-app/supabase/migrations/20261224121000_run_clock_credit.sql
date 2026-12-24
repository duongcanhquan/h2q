-- Dán toàn bộ file này vào Supabase SQL Editor rồi chạy.
-- Ghi chú lần chấm và cờ admin đã sửa công.

alter table public.staff_punches add column if not exists note text;
alter table public.attendance add column if not exists admin_edit boolean not null default false;
