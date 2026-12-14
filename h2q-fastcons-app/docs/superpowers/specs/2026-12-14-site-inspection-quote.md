# Kiểm tra thực địa và báo giá theo gói

Một gói là một việc khách hỏi, chưa chắc đã thi công. Kiểm tra thực địa và báo giá là hai màn của cùng gói đó. Mã gói (KS-00001) đi cùng từ lúc mở đến lúc triển khai hoặc kết luận không làm.

Báo giá mua của nhà cung cấp nằm trong Kho, mục Báo giá mua. Đó là sổ khác, không dùng cho khách.

## Gói nối các màn

Từ danh sách gói, mỗi dòng có đường sang Kiểm tra thực địa. Người được phân quyền báo giá còn có đường sang Báo giá của đúng gói đó. Trên cả hai màn có thanh gói: Kiểm tra thực địa, Báo giá, và Công trình khi đã triển khai.

Người có ô Thi công và được giao chỉ vào kiểm tra thực địa của gói mình. Họ không nhận đơn giá, không xuất Excel. Cửa báo giá chỉ hiện khi có ô Báo giá cho khách, hoặc là admin.

## Kiểm tra thực địa

Người có ô Quản lý bấm Mở gói, rồi Tạo gói: tên, khách, địa chỉ, kỹ sư được giao.

Hiện trường chia thành khu vực. Tên khu vực trong một gói không trùng. Mỗi vấn đề thuộc một khu vực, có tên, mô tả và cách xử lý riêng. Mỗi vấn đề có một hoặc nhiều ảnh. Ghi chú ảnh trước, rồi bấm Chụp ảnh hoặc Ảnh trong máy. Nhiều ảnh có thể dùng cùng một ghi chú. Ảnh được thu về cạnh dài nhất 1600 pixel, lưu JPEG, rồi máy chủ nén lại trước khi ghi. File gốc không được lưu. Bấm ảnh để xem lớn: trên máy tính ảnh bên trái và ghi chú bên phải, trên điện thoại ghi chú nằm dưới ảnh. Khi gói còn đang khảo sát thì đổi được tên khu vực, chuyển vấn đề sang khu vực khác, và xóa ảnh sai.

Cuối gói có một đoạn cách thức triển khai chung.

Gửi chỉ khi:

- đã có cách thức triển khai chung
- có ít nhất một khu vực, mỗi khu vực có ít nhất một vấn đề
- mỗi vấn đề có tên và ít nhất một ảnh đã ghi chú

Sau khi gửi, không thêm vấn đề và không thêm ảnh. Quản lý chuyển gói này cho người báo giá. Kết luận không làm chỉ khi gói còn đang khảo sát hoặc đã gửi, chưa chuyển báo giá.

## Báo giá của gói

Chỉ lập giá khi gói đang báo giá. Sau khi chốt, khung giá chỉ xem và xuất Excel. Người xem là admin, hoặc người có ô Báo giá cho khách.

Màn báo giá đọc lại khu vực, vấn đề, ảnh và ghi chú, không sửa hiện trường. Nút Đưa vấn đề kiểm tra vào khung giá tạo một dòng cho mỗi vấn đề chưa có dòng. Dòng giữ mã vấn đề để còn biết giá ấy của việc nào.

Mỗi dòng cần tên và khối lượng lớn hơn 0. Đơn giá không âm. Thành tiền làm tròn đồng. Chốt thì mỗi dòng phải có đơn vị và đơn giá lớn hơn 0. Excel có cột khu vực và vấn đề.

Đang báo giá thì dừng bằng Dừng báo giá, phải ghi lý do. Đã chốt mà khách không nhận thì Hủy báo giá, phải ghi lý do. Hai nút này không dùng khi gói chưa chuyển sang báo giá.

## Triển khai

Quản lý chỉ bấm triển khai khi báo giá đã chốt. Nhập mã công trình chưa dùng, ngày nếu đã có, và chọn ít nhất một người theo dõi. Công trình nhận địa chỉ hiện trường và các hạng mục theo tên dòng giá kèm tên khu vực, không nhận đơn giá. Nhật ký là báo cáo ngày. Ô tổng kết nằm trên sổ công trình.

Gói đã triển khai không kết luận không làm và không hủy ngược.
