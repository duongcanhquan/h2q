# Kiểm soát ca ngắn, vào muộn và bảng chấm công

Ngày: 2026-12-25

## Việc cần làm

Vào ca rồi tan ngay, hoặc chấm ngoài giờ làm, không được tính đủ ca. Các lỗ cùng kiểu phải bị chặn trên tự chấm, kỹ sư chấm công nhân, tổng kết tháng và lương. Danh sách tháng trên máy tính hiện thành bảng cột, điện thoại giữ thẻ từng ngày.

## Lỗ đã thấy

- Tính công chỉ nhìn giờ tan từ 16:30. `23:27–23:27`, `16:31–16:32`, `15:00–16:30` đang ra đủ ca.
- Vào rồi tan dưới 30 phút buổi sáng đang ra nửa ca.
- Giờ ra bằng hoặc trước giờ vào vẫn có thể ra đủ ca nếu giờ tan sau 16:30.
- Vào sau 17:00 rồi quên tan đang ra nửa ca.
- Lương cùng một ngày lấy dòng ghi sau cùng, nên ca ngắn ở khách sau có thể đè ca đủ ở khách trước.
- Tăng ca vẫn cộng khi ca chính không tính công.
- Tổng kết tháng ghép nhiều thông tin thành một dòng dài trên máy tính.

## Quy tắc đã chốt

- Không có giờ vào: Vắng.
- Có vào, chưa tan: nếu vào từ 17:00 trở đi thì Vắng; còn lại Nửa ngày.
- Có vào và tan: nếu giờ ra không sau giờ vào, hoặc ở lại dưới 30 phút, thì Vắng.
- Vào từ 11:30 trở đi: tối đa Nửa ngày, dù tan từ 16:30.
- Tan trước 16:30: Nửa ngày, vẫn bắt buộc ghi chú như cũ.
- Đủ ca chỉ khi vào trước 11:30, ở lại ít nhất 30 phút, và tan từ 16:30.
- Quên tan ca sáng vẫn Nửa ngày. Hôm sau là ca mới.
- Admin sửa mọi dòng. Nút Chấm đúng công hiện với Nửa ngày và Vắng đã có giờ vào. Người lao động chỉ xem tháng của mình.
- Tăng ca chỉ cộng khi ca chính không phải Vắng.
- Cùng một ngày nhiều dòng: lương lấy mức công cao nhất trong các dòng còn tính, không lấy dòng ghi sau.
- Tháng đã chốt vẫn khóa.
- Mỗi người mỗi ngày một lần vào và một lần tan. Bấm chấm xong phải xác nhận. Câu xác nhận gọi tên người chấm, không dùng chữ bạn. Quay lại thì không ghi công.

## Hiển thị

Máy tính, từ 1024px: bảng cột Người, Ngày, Khách, Vào, Ra, Công, Tăng ca, Ghi chú, rồi nút sửa nếu có quyền. Điện thoại giữ thẻ. Tháng của tôi trên máy tính dùng cột Ngày, Vào, Ra, Công, Ghi chú.

## Cách đã chọn

Sửa một hàm tính công dùng chung. Mọi chỗ đang gọi hàm đó nhận quy tắc mới. Không chặn nút tan ca; lần chấm vẫn lưu để admin xem.

Ba cách đã cân nhắc:

1. Siết hàm tính công, giữ lần chấm, admin sửa. Khớp yêu cầu kiểm soát mà không mất dấu.
2. Chặn tan ca trong 30 phút. Mất lần chấm nếu bấm nhầm, khó đối soát.
3. Chỉ cảnh báo, vẫn tính như cũ. Không hết lỗi ngớ ngẩn.

Chọn cách 1.
