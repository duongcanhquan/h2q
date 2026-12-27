# Làm thêm trên màn chấm và ảnh ngày cũ

Ngày: 2026-12-27

Người dùng đã chốt thiết kế này.

## Việc cần làm

Sau khi chọn địa điểm, màn **Chấm** có nút **Đăng ký làm thêm hôm nay**. Ngày quá khứ khai trong **Tháng của tôi**, có ô tải ảnh minh chứng.

## Cách đã chọn

Nút làm thêm nằm ngay dưới nút vào ca / tan ca. Sau tan ca, nút làm thêm thành nút lớn còn lại. Bấm vào mở form trên cùng màn: làm gì, từ giờ, đến giờ, gửi. Không nhảy sang tháng.

Cách khác đã bỏ: chỉ để làm thêm trong cửa sổ ngày; bắt buộc ảnh cho mọi yêu cầu.

## Màn hình

- Đã chọn địa điểm thì hiện **Đăng ký làm thêm hôm nay**.
- Form hôm nay không hỏi ảnh.
- Hôm nay đã có yêu cầu làm thêm **Chờ duyệt** thì hiện **Chờ duyệt**, không gửi thêm.
- **Tháng của tôi** vẫn mở cửa sổ ngày cho ngày cũ.
- Ngày trước hôm nay: ô **Ảnh minh chứng**, không bắt buộc, tối đa 2 ảnh. Dùng cho cả **Đăng ký làm thêm** và **Yêu cầu sửa đổi**.
- Người duyệt thấy ảnh trên dòng yêu cầu.
- Tháng đã chốt thì chỉ xem.

## Luật

- Làm thêm vẫn cần việc làm và giờ từ-đến. Sửa ngày vẫn cần lý do.
- Chỉ gửi khi đã chọn địa điểm làm việc.
- Người tự chấm gửi được ảnh, không cần quyền thi công.
- Ảnh lưu cùng yêu cầu. Cần chạy file SQL mới trên Supabase.
