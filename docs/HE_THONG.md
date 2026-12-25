# H2Q Cons đang chạy

Ứng dụng làm việc là `h2q-fastcons-app` (Next.js, Vercel, Supabase). `h2q_core` là app Frappe cũ, không cần để vận hành PWA.

## Việc hằng ngày

- Hiện trường: nhật ký ngày, báo cáo tổng, tài liệu, chấm công. Cán bộ chấm chọn tên khách hàng, không chọn từng công trình. Kho dữ liệu cài vị trí nhà máy của khách để so GPS và khoảng cách nhà cung cấp.
- Mở công trình: giao thực địa, tạo chi tiết dự án, hoặc quản lý làm sẵn hạng mục rồi bấm chạy. Thực địa xong thì báo giá trên cùng gói, xem file kỹ thuật và ảnh ghi chú. Xác nhận làm dùng lại công trình đã mở. Kỹ sư chỉ thấy hạng mục sau khi chạy, và không thấy đơn giá nếu chưa có quyền báo giá.
- Văn phòng: kho (nhập ghi sổ ngay, xuất lưu nháp rồi ghi), thiết bị, thanh toán, sổ quỹ.
- Kế toán: ghi sổ kép, báo cáo kỳ, kiểm soát cho kế toán trưởng và giám đốc.
- Nhân sự: hồ sơ lương, ngày công, tăng ca, thưởng. Kế toán bấm ghi thì sinh chứng từ Nợ 642 / Có 334.
- Hồ sơ vào cổng: admin hiện trường và an toàn ghi giấy người, giấy máy, danh sách người và xe, ảnh hoặc file scan. Chỉ theo dõi thiếu hạn. Không chặn bắt đầu chạy.
- Quy định nhà máy: chỉ mở từ link **Đọc quy định nhà máy** dưới nút đăng nhập, hoặc mục menu sau khi vào hệ thống. Trang `/rules` đọc được khi chưa đăng nhập. Có mục lục, tìm kiếm, hình, file gốc để tải.

Hướng dẫn thao tác nằm trong app, mục Hướng dẫn. Quy định nhà máy nằm ở `/rules`.

## SQL

Project mới chạy bốn file trong `h2q-fastcons-app/supabase/migrations`, theo tên:

- `20261102120000_base.sql` — toàn bộ bảng, quyền và kho từ trước
- `20261216180000_general_ledger.sql` — sổ cái
- `20261216220000_equipment_yard.sql` — thiết bị
- `20261216230000_payroll.sql` — hồ sơ lương
- `20261216240000_load_speed.sql` — đếm tiến độ trong cơ sở dữ liệu, để bảng tổng không kéo cả danh sách hạng mục
- `20261217120000_worker_care.sql` — chăm sóc nhân công
- `20261220150000_survey_reuse_project.sql` — triển khai dùng lại công trình đã mở lúc giao thực địa; người báo giá đọc file kỹ thuật của gói
- `20261220160000_site_papers.sql` — ô quyền admin hiện trường và an toàn, giấy vào cổng, danh sách người và xe theo ngày
- `20261225100000_customer_location.sql` — vị trí nhà máy khách hàng để so điểm danh và nhà cung cấp

Cơ sở đã chạy các file cũ thì không chạy lại file gốc. Chỉ chạy các file tháng 12 nếu chưa chạy, kể cả file tốc độ, file chăm sóc nhân công, file dùng lại công trình thực địa và file hồ sơ vào cổng.
