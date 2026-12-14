# Kiểm tra thực địa và báo giá theo gói

Một gói là một việc khách hỏi, chưa chắc đã thi công. Kiểm tra thực địa và báo giá là hai màn của cùng gói đó. Mã gói (KS-00001) đi cùng từ lúc mở đến lúc triển khai hoặc kết luận không làm.

Báo giá nhà cung cấp ở mục Báo giá là sổ khác, không dùng cho khách.

## Gói nối các màn

Từ danh sách gói, mỗi dòng có đường sang Kiểm tra thực địa. Người được phân quyền báo giá còn có đường sang Báo giá của đúng gói đó. Trên cả hai màn có thanh gói: Kiểm tra thực địa, Báo giá, và Công trình khi đã triển khai.

Kỹ sư được giao chỉ vào được kiểm tra thực địa của gói mình. Họ không nhận đơn giá, không xuất Excel.

## Kiểm tra thực địa

Quản lý (admin hoặc chỉ huy) mở gói: tên, khách, địa chỉ, kỹ sư được giao.

Kỹ sư ghi từng vấn đề: tên vấn đề, mô tả, cách xử lý riêng. Mỗi vấn đề có một hoặc nhiều ảnh. Mỗi ảnh có ghi chú của chính ảnh đó. Cuối gói có một đoạn cách thức triển khai chung.

Gửi chỉ khi:

- đã có cách thức triển khai chung
- có ít nhất một vấn đề, mỗi vấn đề có tên
- mỗi vấn đề có ít nhất một ảnh đã ghi chú

Sau khi gửi, không thêm vấn đề và không thêm ảnh. Quản lý chuyển gói này cho người báo giá, hoặc kết luận không làm.

## Báo giá của gói

Chỉ mở khi gói đang báo giá hoặc đã chốt. Người xem là admin, hoặc người được tích quyền báo giá.

Màn báo giá đọc lại các vấn đề và ảnh của gói, không sửa hiện trường. Nút Đưa vấn đề vào khung giá tạo một dòng cho mỗi vấn đề chưa có dòng. Dòng giữ mã vấn đề để còn biết giá ấy của việc nào.

Mỗi dòng cần tên và khối lượng lớn hơn 0. Đơn giá không âm. Thành tiền làm tròn đồng. Chốt báo giá thì mỗi dòng phải có đơn giá lớn hơn 0. Xuất Excel kèm tên vấn đề kiểm tra.

## Triển khai

Quản lý chỉ bấm triển khai khi báo giá đã chốt. Nhập mã công trình chưa dùng và chọn kỹ sư theo dõi. Công trình nhận các hạng mục theo tên dòng giá, không nhận đơn giá. Nhật ký là báo cáo ngày. Ô tổng kết nằm trên sổ công trình.

Gói đã triển khai không kết luận không làm.
