# H2Q Cons đang chạy

Ứng dụng làm việc là `h2q-fastcons-app` (Next.js, Vercel, Supabase). `h2q_core` là app Frappe cũ, không cần để vận hành PWA.

## Việc hằng ngày

- Hiện trường: nhật ký ngày, báo cáo tổng, tài liệu, chấm công.
- Văn phòng: kho (nhập ghi sổ ngay, xuất lưu nháp rồi ghi), thiết bị, thanh toán, sổ quỹ.
- Kế toán: ghi sổ kép, báo cáo kỳ, kiểm soát cho kế toán trưởng và giám đốc.
- Nhân sự: hồ sơ lương, ngày công, tăng ca, thưởng. Kế toán bấm ghi thì sinh chứng từ Nợ 642 / Có 334.

Hướng dẫn thao tác nằm trong app, mục Hướng dẫn.

## SQL

Chạy mọi file trong `h2q-fastcons-app/supabase/migrations` theo tên, từ cũ đến mới, trên SQL Editor. File sau sửa file trước, không gộp ngược.

Ba file mới nhất nếu cơ sở đã chạy đến giữa tháng 12:

- `20261216180000_general_ledger.sql` — sổ cái
- `20261216220000_equipment_yard.sql` — quản lý sửa thiết bị
- `20261216230000_payroll.sql` — hồ sơ lương
