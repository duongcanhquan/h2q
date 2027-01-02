# H2Q Cons đang chạy

Ứng dụng làm việc là `h2q-fastcons-app` (Next.js, Vercel, Supabase). `h2q_core` là app Frappe cũ, không cần để vận hành PWA.

## Việc hằng ngày

- Hiện trường: nhật ký ngày, báo cáo tổng, tài liệu, chấm công. Cán bộ chấm chọn tên khách hàng, không chọn từng công trình. Mỗi người mỗi ngày chỉ một lần vào ca, tan ca, tăng ca vào và kết thúc tăng ca. Đổi khách trong ngày không mở lại bước đã chấm. Đăng nhập xong thì mở Chấm công. Mỗi lần chấm phải xác nhận, câu chào gọi tên người đó. Máy hỏi vị trí một lần; đã có phép thì tự lấy vị trí, nút Cho phép vị trí chỉ hiện khi chưa có phép. Đăng nhập lại thì tự lấy vị trí mới. Chấm vào ca hoặc tan ca thành công thì phát câu cảm ơn. Máy và máy chủ đều bắt buộc có vị trí mới thì mới ghi; thiếu vị trí thì lưu lý do và nhân viên gửi yêu cầu sửa đổi kèm ảnh. Đủ ca khi vào trước 11:30 và tan từ 16:30. Ở lại dưới 30 phút hoặc vào từ 17:00 rồi quên tan thì không tính công. Vào từ 11:30 trở đi tối đa nửa ca. Cuối tuần làm bù vẫn chấm vào ca và tan ca như ngày thường. Tăng ca chỉ sau khi đã tan ca. Kho dữ liệu cài vị trí nhà máy của khách để so GPS và khoảng cách nhà cung cấp.
- Mở công trình: giao thực địa, tạo chi tiết dự án, hoặc quản lý làm sẵn hạng mục rồi bấm chạy. Thực địa xong thì báo giá trên bảng BOQ của gói; bấm tên vấn đề để xem ảnh, ghi chú và tài liệu. Xác nhận làm dùng lại công trình đã mở và chép khối lượng, đơn giá sang dự toán. Sổ công trình sửa khối lượng trên bảng và vẫn mở được khảo sát. Kỹ sư chỉ thấy hạng mục sau khi chạy, và không thấy đơn giá nếu chưa có quyền báo giá.
- Tiến độ: menu Thi công có mục Tiến độ. Màn `/schedule` hiện bảng Gantt theo hạng mục, mũi tên khi đủ ngày kế hoạch, và xuất PDF khổ A3 ngang. Hiện trường không sửa ngày kế hoạch. Trễ phải có lý do.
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
- `20261220170000_fix_new_systems.sql` — sửa hệ thống mới
- `20261222120000_lock_access.sql` — khóa quyền đọc sổ tiền và ảnh
- `20261224100000_staff_clock.sql` — chấm công nhân viên
- `20261224110000_supplier_catalog.sql` — sổ nhà cung cấp
- `20261224120000_clock_credit.sql` — nửa ca, ghi chú tan ca, admin sửa công
- `20261225100000_customer_location.sql` — vị trí nhà máy khách hàng để so điểm danh và nhà cung cấp
- `20261225120000_copy_quote_boq.sql` — chép khối lượng và đơn giá từ báo giá sang dự toán sau khi triển khai
- `20261227120000_hr_payroll.sql` — lương nhân viên, yêu cầu làm thêm, nghỉ bù, ngày lễ
- `20261227140000_query_speed.sql` — chỉ mục đọc nhanh
- `20261227200000_claim_photo.sql` — ảnh minh chứng cho yêu cầu chấm công
- `20261228100000_leave_requests.sql` — đơn xin nghỉ
- `20261228150000_payroll_read.sql` — quyền đọc dữ liệu lương
- `20261229120000_gps_fail.sql` — lý do các lần chấm công bị chặn vì thiếu vị trí

Cơ sở đã chạy các file cũ thì không chạy lại file gốc. Cơ sở đang chạy chỉ dán các file `*_run_*.sql` chưa chạy: `20261220180000_run_gate_sql.sql`, `20261222121000_run_lock_access.sql`, `20261224101000_run_staff_clock.sql`, `20261224111000_run_supplier_catalog.sql`, `20261224121000_run_clock_credit.sql`, `20261225101000_run_customer_location.sql`, `20261225121000_run_copy_quote_boq.sql`, `20261227121000_run_hr_payroll.sql`, `20261227140000_query_speed.sql`, `20261227201000_run_claim_photo.sql`, `20261228101000_run_leave_requests.sql`, `20261228151000_run_payroll_read.sql`, `20261229121000_run_gps_fail.sql`.
