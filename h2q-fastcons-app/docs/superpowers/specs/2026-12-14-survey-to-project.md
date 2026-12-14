# Khảo sát, báo giá khách, triển khai công trình

Phần kiểm tra thực địa và báo giá theo từng gói nằm ở spec `2026-12-14-site-inspection-quote.md`.

Khảo sát là việc trước khi nhận thi công. Gói có thể kết thúc bằng không làm.

## Ai làm gì

- Quản lý (admin hoặc chỉ huy) mở gói, giao kỹ sư, chuyển cho người báo giá, triển khai hoặc kết luận không làm.
- Kỹ sư được giao chụp ảnh, ghi chú từng ảnh, ghi cách triển khai, rồi gửi.
- Người được tích "Được xem và lập báo giá" lập khung giá và xuất Excel. Admin luôn có quyền này.
- Kỹ sư theo dõi công trình sau triển khai ghi nhật ký hàng ngày và nội dung tổng kết. Họ thấy hạng mục, không thấy đơn giá.

## Trạng thái

`mo` đang khảo sát → `da_gui` đã gửi → `dang_bao_gia` đang báo giá → `da_bao_gia` đã chốt → `trien_khai` đã tạo công trình.

Từ các bước trước triển khai, quản lý có thể chuyển sang `khong_lam`. Gói đã triển khai không quay lại.

## Điều kiện

- Mở gói: phải có tên gói và khách hàng.
- Ảnh: chỉ khi đang khảo sát, phải là ảnh, phải có ghi chú.
- Gửi: phải có ít nhất một ảnh và cách thức triển khai.
- Chuyển báo giá: chỉ từ gói đã gửi.
- Khung giá: mỗi dòng có tên hạng mục và khối lượng lớn hơn 0. Đơn giá không âm. Thành tiền làm tròn đồng.
- Chốt giá: khung phải có ít nhất một dòng hợp lệ.
- Triển khai: chỉ khi đã chốt, mã công trình chưa tồn tại. Tạo công trình và hạng mục từ tên dòng báo giá. Không chép đơn giá sang dự toán.
- Đọc đơn giá và xuất Excel: admin hoặc `profiles.can_quote`. Người khác không nhận đơn giá trong API.

## Màn hình

Mục Khảo sát. Sổ công trình có ô Nội dung tổng kết. Người dùng có ô cấp quyền báo giá.
