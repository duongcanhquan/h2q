# Âm thanh cảm ơn sau khi chấm công

Ngày: 2027-01-02

Người dùng đã chốt bản thiết kế này.

## Việc cần làm

Nhân viên tự chấm công thành công thì máy phát một câu cảm ơn:

- Vào ca: **Cảm ơn bạn, chúc bạn một ngày làm việc hiệu quả**
- Tan ca: **Cảm ơn bạn đã nỗ lực cống hiến**

Hai file đã tạo bằng giọng Linh, người dùng đã nghe và giữ:

- `h2q-fastcons-app/public/clock-audio/vao-ca.m4a`
- `h2q-fastcons-app/public/clock-audio/tan-ca.m4a`

## Khi nào phát

Chỉ phát khi cả hai việc đã xong: máy chủ ghi lần chấm của chính nhân viên, và lần đó là vào ca hoặc tan ca.

Không phát khi:

- Quản lý chấm hộ công nhân
- Thiếu vị trí
- Máy chủ từ chối
- Gửi yêu cầu chấm bù
- Bấm xác nhận nhưng lần chấm chưa thành công

Câu chào trên màn hình trước khi xác nhận giữ nguyên.

## Cách phát

iPhone thường tắt tiếng nếu chờ lấy vị trí xong mới mở loa, vì lúc đó thao tác bấm đã qua.

1. Lúc bấm **Xác nhận**, máy chuẩn bị loa.
2. Sau khi máy chủ ghi thành công, phát đúng file của lần đó.
3. Nếu loa bị chặn, công vẫn được ghi. Không hiện thêm thông báo lỗi loa.

File nằm trong `public/clock-audio/` và mở bằng đường `/clock-audio/vao-ca.m4a` hoặc `/clock-audio/tan-ca.m4a`.

## Kiểm tra

- Chọn đúng file theo vào ca hoặc tan ca.
- Màn chấm của tôi chỉ gọi phát sau khi máy chủ ghi thành công.
- Màn chấm hộ không phát.
- Lần chấm hỏng không phát.

## Không làm

- Không thu lại giọng khác.
- Không phát lúc quản lý chấm hộ.
- Không đổi luật lấy vị trí hay luật ghi công.
