# Nửa ca, ghi chú và admin sửa công

Ngày: 2026-12-24

## Việc cần làm

Người lao động tự chấm công. Nếu quên tan ca hoặc về sớm, hệ thống không được tính đủ ngày. Admin xem tổng kết, đọc ghi chú, rồi sửa hoặc bù công. Người lao động xem danh sách tháng của mình, không sửa.

## Quy tắc đã chốt

- Ca sáng kết thúc lúc 11:30.
- Vào buổi sáng, quên tan ca: nửa ca. Hôm qua giữ nửa ca. Hôm nay là ca mới.
- Tan ca trước 16:30: nửa ca, bắt buộc ghi chú.
- Tan ca từ 16:30 trở đi: đủ ca. Tan trước 17:00 vẫn có ô ghi chú.
- Có giờ vào mà chưa tan ca: nửa ca, không tính đủ ngày.
- Tăng ca chỉ cộng khi có đủ giờ vào tăng ca và giờ kết thúc tăng ca.
- Admin sửa mọi dòng: giờ vào, giờ ra, nửa ca, đủ ca, vắng, ghi chú. Nút **Chấm đúng công** nâng nửa ca thành đủ ca khi đã xác minh quên.
- Người lao động xem tháng của mình: từng ngày, giờ, nửa ca hoặc đủ ca, ghi chú. Không sửa.
- Tháng đã chốt thì khóa chấm và khóa sửa.
- Công nhân do kỹ sư chấm cùng quy tắc nửa ca và ghi chú.

## Cách đã chọn

Giữ luồng chấm hiện tại. Thêm quy tắc tính công, cột ghi chú lần chấm, cờ admin đã sửa trên dòng công, danh sách tháng chỉ xem, và form sửa của admin.

Ba cách đã cân nhắc:

1. Tính lại từ lần chấm, admin sửa thì khóa dòng công. Khớp lương nửa ngày sẵn có.
2. Chỉ hiện cảnh báo, vẫn tính đủ ngày. Lệch với yêu cầu.
3. Bắt tan ca mới cho vào ngày sau. Trái với yêu cầu hôm nay là ca mới.

Chọn cách 1.

## Mục tiêu

- Lương đọc `Nửa ngày` = 0,5 công.
- Tổng kết tháng hiện nửa ca, thiếu tan ca, ghi chú.
- Tự chấm tan ca sớm thì hỏi ghi chú trên điện thoại.
- **Của tôi** có danh sách tháng, không có nút sửa.

## Ngoài phạm vi

- Không đổi ca chuẩn 07:30–17:00.
- Không cho người lao động tự sửa giờ.
