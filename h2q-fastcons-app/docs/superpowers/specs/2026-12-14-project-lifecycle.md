# Vòng đời một việc xây dựng

Một việc đi theo một gói, từ khảo sát đến khi kế toán nhận hồ sơ. Menu chỉ có chỉ mục lớn. Các khâu nhỏ nằm trong chỉ mục đó và nối sang nhau. Địa chỉ cũ vẫn mở được.

## Quyền xem

Quyền là ô được tích, ghi trong `2026-12-14-duties.md`. Vai trò Kỹ sư hoặc Chỉ huy không tự mở thêm việc.

- Thi công, và được giao vào gói: thấy khu vực, vấn đề, ảnh, ghi chú và cách triển khai. Không thấy đơn giá, không xuất Excel, không bấm chấp thuận.
- Quản lý: mở gói, giao người, chia khu vực, chuyển sang bóc tách, triển khai hoặc dừng. Thấy đơn giá chỉ khi có thêm ô Báo giá cho khách. Admin luôn thấy đơn giá.
- Báo giá cho khách: thấy ảnh và ghi chú để bóc tách, nhập khối lượng và đơn giá, xuất Excel. Không tự triển khai nếu chưa có ô Quản lý.
- Người theo dõi sau triển khai: thấy hạng mục, nhật ký, tổng kết. Không thấy khung giá.
- Kế toán dùng Thanh toán và Sổ quỹ trong nhóm Kế toán. Phiếu thanh toán chỉ lấy khối lượng đã nghiệm thu và biên bản chấp nhận. Sổ quỹ văn phòng chỉ admin ghi.
- Ảnh khảo sát và ảnh hồ sơ được thu nhỏ trước khi lưu. File gốc không được giữ.

## 1. Khảo sát theo khu vực

Quản lý mở gói: tên, khách, địa chỉ, kỹ sư.

Kỹ sư chia hiện trường thành khu vực, ví dụ Móng, Tầng 1, Mái. Mỗi vấn đề thuộc một khu vực. Vấn đề có mô tả, cách xử lý của kỹ sư, và ảnh. Mỗi ảnh có ghi chú riêng. Cuối gói có cách thức triển khai chung.

Gửi chỉ khi có cách triển khai, có ít nhất một khu vực, mỗi khu vực có ít nhất một vấn đề, mọi vấn đề đã vào khu vực, và mỗi vấn đề có ít nhất một ảnh. Khi gói còn đang khảo sát thì đổi được tên khu vực, chuyển vấn đề sang khu vực khác, và xóa ảnh sai.

## 2. Bóc tách và báo giá

Quản lý chuyển gói đã gửi cho người báo giá. Người đó thấy khu vực, vấn đề, ảnh và ghi chú. Nút đưa vấn đề vào khung giá tạo dòng, giữ khu vực và vấn đề. Khối lượng lớn hơn 0. Chốt thì mỗi dòng có đơn vị và đơn giá lớn hơn 0. Thành tiền làm tròn đồng. Excel có cột khu vực và vấn đề. Sau khi chốt không sửa khung giá.

## 3. Chấp thuận hoặc hủy

Khi giá đã chốt, quản lý ghi quyết định của khách.

- Chấp thuận: nhập mã công trình chưa dùng, ngày bắt đầu và ngày kết thúc nếu đã có, chọn ít nhất một người theo dõi, bấm triển khai. Hệ thống tạo công trình, mang địa chỉ hiện trường sang, và tạo hạng mục theo tên dòng giá kèm tên khu vực. Không chép đơn giá.
- Hủy khi đang báo giá hoặc đã chốt: phải ghi lý do. Gói kết thúc, không triển khai.
- Kết luận không làm, không cần lý do khách, chỉ khi gói còn đang khảo sát hoặc đã gửi mà chưa chuyển báo giá.

Gói đã triển khai không hủy ngược lại.

## 4. Triển khai

Trong sổ công trình của mã vừa tạo:

- Hạng mục là đầu việc để theo dõi.
- Tiến độ ghi ngày làm.
- Giao thầu và gói việc để giao nhà thầu phụ, đội hoặc cá nhân.
- Điều hành ghi tiền giao đội, đứng riêng khỏi kho và khỏi hợp đồng.

Người theo dõi ghi nhật ký mỗi ngày và nội dung tổng kết.

## 5. Nghiệm thu rồi sang kế toán

Phiếu nghiệm thu chốt thì mới có biên bản. Biên bản cần địa điểm. Không chấp nhận thì ghi lý do và không cho làm tiếp. Chỉ biên bản chấp nhận, chưa lên hồ sơ, mới vào thanh toán. Thanh toán trừ giữ lại và thu hồi tạm ứng. Sổ quỹ ghi tiền mặt sau khi có chứng từ, không thay hồ sơ thanh toán.

## Danh mục

Thi công: Công trình, Thực địa.

Kiểm soát: Chờ duyệt, Điều hành.

Quản lý: Sổ công trình, Kho, Văn thư. Trong sổ công trình có dự toán, tiến độ, báo cáo, phát sinh, giao thầu và gói việc. Thanh toán không nằm trong sổ này.

Kế toán: Thanh toán, Sổ quỹ.

Nhân sự: Người dùng.

Chung: Hướng dẫn cho mọi người. Kiểm toán chỉ admin.

Trong kho: phiếu kho, nhà cung cấp, báo giá mua. Báo giá mua không phải báo giá gửi khách.

Trong văn thư: công văn, hồ sơ, tìm kiếm.
