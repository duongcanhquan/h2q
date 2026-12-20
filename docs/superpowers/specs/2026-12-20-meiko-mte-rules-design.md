# Trang quy định nhà máy Meiko và thẻ phạt MTE

Ngày: 2026-12-20

## Việc cần làm

Mọi người đọc được bộ quy định khi vào nhà máy Meiko, kể cả khi chưa đăng nhập. Thẻ phạt vận hành theo MTE, vì MTE là nhà thầu chính. Trang có tab tra cứu, hình thẻ, tìm kiếm. Màn đăng nhập và đầu menu có link mở trang này.

Lần này làm phần thông tin công khai. Sổ lưu ý từng công trình và ghi lỗi trên báo cáo ngày làm sau, dùng cùng danh mục.

## Vì sao làm

H2Q là thầu phụ. Quy định nằm trong file Excel MTE và các bản scan Meiko. Hệ thống chưa có chỗ đọc chung. Người hiện trường cần mở được trên điện thoại, không phụ thuộc tài khoản.

## Nguồn

- Excel MTE `MTE_Quản lý an toàn & lao động nhà thầu_20261215_R0`: thang điểm, 15 thảm họa, 16 nhóm, 264 lỗi, tái phạm, thuật ngữ.
- Meiko Z2703 rev 15: quy trình thi công.
- Meiko SS R-SS-20240926-01: nội quy ATVSLĐ, hotline 0904882045.
- Z0810: thẻ vào nhà máy.
- Z2701: giấy phép lửa.
- Z1801: chất thải thi công.
- TLĐK 05: làm việc trên cao.
- TLĐK 06: kho, gia công, văn phòng QLTC.

Thẻ xanh / vàng / đỏ của SS Meiko không dùng để chấm H2Q. Trang ghi rõ thẻ phạt lấy theo MTE.

Các mã Z2703 dẫn mà chưa có file: Z4517, Z2702, Z0804, Z1802, Z4501. Trang ghi “chưa đưa vào”, không bịa nội dung.

## Đường vào

- Địa chỉ `/rules`. Không cần đăng nhập.
- Màn đăng nhập có link **Đọc quy định nhà máy**.
- Menu có mục **Quy định nhà máy** ngay đầu, trên Bảng điều khiển. Mọi ô quyền đều thấy.
- Trang quy định có link **Đăng nhập** về `/login`.

## Màn hình

Một trang, ô tìm luôn hiện, các tab:

1. Vào nhà máy
2. Nội quy ATVSLĐ
3. Thẻ phạt MTE
4. Giấy phép thi công
5. Sử dụng lửa
6. Làm việc trên cao
7. Chất thải
8. Kho và mặt bằng
9. Sự cố và bàn giao
10. Tra cứu lỗi

Tab Thẻ phạt MTE: bốn thẻ màu, ba thanh ngưỡng ngày / tuần / tháng, ba hình động ngắn (cộng điểm, tái phạm, ba lỗi 15 điểm), 15 thảm họa, 16 nhóm.

Tìm theo số lỗi, từ khóa, mã tài liệu. Kết quả mở đúng tab và đúng mục.

Giao diện sáng, cùng kiểu H2Q. Nút tối thiểu 44px. Hình bằng icon và chuyển động trên trang. Tôn trọng `prefers-reduced-motion`.

## Luật điểm MTE

- Lần 1: điểm gốc. Lần 2 trong 30 ngày cùng STT: × 1,2. Lần 3 trở đi: × 1,5. Không nhân lũy tiến.
- Thảm họa không nhân hệ số. Mục 1–11 thẻ đỏ ngay. Mục 12–15 thẻ cam ngay.
- Thẻ lấy mức nặng nhất của ngày, tuần, tháng.
- Ngày: 0–25 cải tiến, 26–45 vàng, 46–70 cam, trên 70 hoặc từ 3 lỗi 15 điểm là đỏ.
- Tuần: 0–100, 101–280, 281–500, trên 500.
- Tháng: 0–300, 301–540, 541–1500, trên 1500.

## Quyền cập nhật

Lần này nội dung nằm trong mã nguồn, lấy từ bản đã đọc. Chưa làm màn sửa trên web.

## Để lần sau

- Sổ lưu ý từng công trình, nhắc trên báo cáo ngày.
- Ghi lỗi theo STT, cộng điểm, theo dõi CAPA 24 giờ.
