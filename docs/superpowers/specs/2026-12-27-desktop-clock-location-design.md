# Vị trí chấm công trên máy tính

Ngày: 2026-12-27

Người dùng đã chốt thiết kế này.

## Việc cần làm

Chấm công trên máy tính vẫn lấy được vị trí để so với nhà máy, dù máy không có GPS như điện thoại.

## Cách đã chọn

Điện thoại vẫn thử vị trí chính xác trước, chờ tối đa 12 giây, không hỏi Wi-Fi. Máy tính chờ GPS tối đa 4 giây. Nếu máy tính hết giờ hoặc không có GPS, thử tiếp vị trí Wi-Fi. Lần chấm vẫn lưu khi không lấy được vị trí, gắn **Thiếu vị trí**. Sai số lớn thì admin thấy **GPS yếu** hoặc **Lệch**.

Màn chấm máy tính hiện dòng: bật Vị trí trong cài đặt máy, rồi Cho phép trình duyệt.

Cách khác đã bỏ: bắt buộc GPS như điện thoại; chặn chấm khi máy tính không có tọa độ.

## Luật

- Từ chối quyền thì không hỏi lại ngay trong cùng lần chấm.
- Máy tính không tạo được độ chính xác như chip GPS điện thoại.
- Windows hoặc trình duyệt tắt vị trí thì phần mềm không tự lấy được.
