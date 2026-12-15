-- Mô tả ngắn cho nhà thầu, nhà cung cấp và nhân sự trong kho dữ liệu.
-- Khách hàng đã có cột note. Chạy trên project uaxdbaeyhqcyllksrfiu.

alter table public.subcontractors add column if not exists note text;
alter table public.suppliers add column if not exists note text;
alter table public.workers add column if not exists note text;
