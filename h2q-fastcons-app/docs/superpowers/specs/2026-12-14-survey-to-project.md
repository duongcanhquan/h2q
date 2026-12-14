# Khảo sát, báo giá khách, triển khai công trình

Phần kiểm tra thực địa và báo giá theo từng gói nằm ở spec `2026-12-14-site-inspection-quote.md`.

Khảo sát là việc trước khi nhận thi công. Gói có thể kết thúc bằng không làm.

## Ai làm gì

Quyền lấy theo ô trong `2026-12-14-duties.md`.

- Quản lý mở gói, giao kỹ sư, chuyển cho người báo giá, triển khai hoặc kết luận không làm.
- Người thi công được giao chụp ảnh hoặc chọn ảnh trong máy, ghi chú, ghi cách triển khai, rồi gửi. Ảnh được nén, không lưu file gốc.
- Người có ô Báo giá cho khách lập khung giá và xuất Excel. Admin luôn có quyền này. Ô này không đi kèm ô Quản lý.
- Người theo dõi công trình sau triển khai ghi nhật ký hàng ngày và nội dung tổng kết. Họ thấy hạng mục, không thấy đơn giá.

## Trạng thái

`mo` đang khảo sát → `da_gui` đã gửi → `dang_bao_gia` đang báo giá → `da_bao_gia` đã chốt → `trien_khai` đã tạo công trình.

Từ các bước trước triển khai, quản lý có thể chuyển sang `khong_lam`. Gói đã triển khai không quay lại.

## Điều kiện

- Mở gói: phải có tên gói và khách hàng.
- Ảnh: chỉ khi đang khảo sát, phải là ảnh, phải có ghi chú.
- Gửi: phải có khu vực, mỗi khu vực có vấn đề, mỗi vấn đề có ảnh, và có cách thức triển khai.
- Chuyển báo giá: chỉ từ gói đã gửi.
- Khung giá: mỗi dòng có tên hạng mục và khối lượng lớn hơn 0. Đơn giá không âm. Thành tiền làm tròn đồng. Sau khi chốt không sửa.
- Chốt giá: mỗi dòng có đơn vị và đơn giá lớn hơn 0.
- Dừng hoặc hủy báo giá: chỉ khi đang báo giá hoặc đã chốt, và phải có lý do. Kết luận không làm chỉ khi chưa chuyển báo giá.
- Triển khai: chỉ khi đã chốt, mã công trình chưa tồn tại, có ít nhất một người theo dõi. Tạo công trình, chép địa chỉ, tạo hạng mục từ tên khu vực và tên dòng báo giá. Không chép đơn giá sang dự toán.
- Đọc đơn giá và xuất Excel: admin hoặc ô Báo giá cho khách. Cột `can_quote` được ghi cùng ô đó để dữ liệu cũ không mất quyền.

## Màn hình

Menu Thi công, mục Thực địa. Sổ công trình có ô Nội dung tổng kết. Người dùng có ô Báo giá cho khách, tách khỏi ô Quản lý.
