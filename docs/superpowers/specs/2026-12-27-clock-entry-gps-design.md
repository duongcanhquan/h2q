# Vào app mở chấm công, vị trí hỏi một lần

Ngày: 2026-12-27

Người dùng đã chốt thiết kế này.

## Việc cần làm

Vào phần mềm thì mở sẵn **Chấm công**. Vị trí chính xác hỏi một lần, các lần sau lấy im lặng.

## Cách đã chọn

Đăng nhập, trang chủ, app đã cài, và nút **Vào hệ thống** đều vào `/attendance`. Tổng quan vẫn còn trong menu.

Mở màn chấm thì chỉ lấy GPS khi trình duyệt báo đã cho phép. Lần đầu bấm chấm, điện thoại hỏi. Thành công thì nhớ trên máy. Lần chấm sau lấy vị trí im lặng nếu điện thoại vẫn cho phép. Safari không hỏi được quyền thì mở màn không gọi GPS, để hộp hỏi chỉ hiện lúc chấm.

Cách khác đã bỏ: hỏi GPS ngay khi vừa mở màn; tự cấp quyền thay điện thoại.

## Luật

- Nếu `next` là một trang cụ thể thì về trang đó sau đăng nhập.
- Điện thoại chọn **Chỉ lần này** thì lần sau vẫn có thể hỏi lại. Phần mềm không vượt quyền hệ điều hành.
- Chấm công vẫn lấy vị trí chính xác lúc xác nhận.
