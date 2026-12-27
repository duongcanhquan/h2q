# Tổng kết tháng nhân viên, làm thêm chờ duyệt, xuất Excel

Ngày: 2026-12-27

## Việc cần làm

Admin và nhân sự cần một bảng tổng kết tháng ngắn, một dòng một nhân viên, đủ để gửi kế toán: số công, nửa công sáng thứ 7, ngày làm bù, giờ làm thêm đã duyệt. Có nút tải Excel. Nhân viên được xin sửa ngày thiếu hoặc sai, và xin làm thêm. Mỗi lần làm thêm phải ghi làm gì và dự án nào. Chỉ khi admin hoặc nhân sự chấp nhận thì giờ làm thêm mới vào tổng kết và lương.

Quy chế lương gross, hỗ trợ, setup từng người sẽ làm sau, khi có file quy chế nhân sự. Vòng này chưa làm màn setup lương mới.

## Hiện trạng

- Tab Tổng kết tháng đang liệt kê từng ngày. Ô tổng chỉ có số người, ngày công, thiếu chấm, giờ tăng ca, phủ quyết.
- Nhân viên xem Tháng của tôi, không gửi được yêu cầu.
- Tăng ca đang chấm rồi cộng giờ ngay, không bắt ghi chú, không chờ duyệt.
- Thứ 7 tan từ 16:30 đang tính đủ 1 công, giống ngày thường.
- Lương đang nhân tăng ca cuối tuần hệ số riêng. Tạm thời vòng này tính mọi giờ làm thêm như tăng ca ngày thường.
- App đã xuất Excel ở chỗ khác bằng thư viện sẵn có.

## Quy tắc đã chốt

- Tuần chuẩn: thứ 2 đến hết sáng thứ 7.
- Sáng thứ 7 tính nửa công, vẫn vào lương. Vào trước 11:30 và tan đến 11:30 thì nửa công. Vào từ 11:30 trở đi ngày thứ 7 không tính công ca chính.
- Chiều thứ 7 không nâng thành 1 công. Muốn làm tiếp thì xin làm thêm.
- Chủ nhật và ngày đổi lịch: làm đủ giờ ca chính thì tính công như ngày thường. Nghỉ thứ 2 làm Chủ nhật vẫn được. Không cần lịch đổi ngày riêng: ngày nào có chấm đủ ca thì tính công ngày đó. Cột CN/bù đếm Chủ nhật có công.
- Mọi lần làm thêm, kể cả tối ngày thường, chiều thứ 7, Chủ nhật: nhân viên gửi yêu cầu, ghi làm gì, dự án nào, giờ từ–đến. Không bắt chọn gói việc.
- Bỏ nút chấm Tăng ca và Hết tăng ca trên màn chấm công. Làm thêm chỉ đi bằng yêu cầu.
- Giờ làm thêm lấy từ giờ nhân viên ghi trên yêu cầu. Lúc chấp nhận, admin hoặc nhân sự được sửa lại giờ. Chỉ giờ đã chấp nhận mới cộng.
- Chờ duyệt hoặc không nhận thì không vào lương.
- Tạm thời mọi giờ làm thêm đã duyệt nhân hệ số tăng ca ngày thường, kể cả cuối tuần.
- Nhân viên được xin sửa ngày thiếu, sai, hoặc ghi lý do ngày làm sai. Admin hoặc nhân sự duyệt hoặc không nhận.
- Chấp nhận xin sửa ngày: nếu nhân viên đã ghi giờ đúng thì hệ thống sửa luôn ngày đó. Nếu chỉ ghi lý do, admin hoặc nhân sự điền giờ vào–ra rồi mới chấp nhận. Không đè ngày admin đã sửa tay, trừ khi người duyệt xác nhận sửa.
- Chỉ gửi và duyệt khi tháng chưa chốt.
- Không chốt tháng khi còn yêu cầu chờ duyệt. Đây là quyết định của người viết thiết kế, để số gửi kế toán không còn giờ treo.
- Admin sửa công trực tiếp như hiện nay vẫn giữ. Yêu cầu của nhân viên là đường thêm, không thay nút sửa của admin.

## Ai dùng

- Nhân viên: Tháng của tôi. Xin làm thêm. Xin sửa ngày. Xem trạng thái chờ, đã nhận, không nhận.
- Admin và nhân sự: Tổng kết tháng. Bảng từng người. Danh sách chờ duyệt. Tải Excel. Chấp nhận hoặc không nhận.
- Kế toán: nhận file Excel. Không bắt buộc vào màn duyệt.

## Màn hình

Tổng kết tháng, phần Nhân viên:

```
Tháng 12/2026                         [Tải Excel]
Chờ duyệt: 3

Tên            Công   T7 sáng   CN/bù   Làm thêm   Chờ duyệt   Thiếu
Nguyễn Văn A   22.5   4         1       6 giờ      2 giờ       0
```

Bấm một người thì xem từng ngày trong tháng.

Danh sách chờ duyệt hiện tên, ngày, loại xin làm thêm hoặc xin sửa ngày, nội dung, dự án, rồi hai nút Chấp nhận và Không nhận. Không nhận thì cần ghi lý do ngắn.

Tháng của tôi:

- Nút Xin làm thêm: chọn ngày, chọn dự án, ghi làm gì, ghi giờ từ–đến.
- Nút Xin sửa ngày: chọn ngày, ghi lý do, ghi giờ đúng nếu biết.
- Không còn nút Tăng ca và Hết tăng ca.

Điện thoại: nút to, chữ to, ít chữ, giống màn chấm công hiện tại.

## Excel

Hai sheet:

1. Tổng hợp: một dòng một nhân viên, gồm cả người chưa chấm ngày nào trong tháng. Cột họ tên, công, nửa công, sáng thứ 7, ngày Chủ nhật hoặc làm bù, giờ làm thêm đã duyệt, giờ chờ duyệt, ngày thiếu chấm, ghi chú. Đưa cả người chưa chấm là quyết định của người viết thiết kế, để kế toán thấy đủ danh sách.
2. Chi tiết: một dòng một ngày. Cột họ tên, ngày, thứ, vào, ra, công, làm thêm đã duyệt, dự án, nội dung làm thêm, yêu cầu sửa, trạng thái duyệt.

Tên file: `cham-cong-nhan-vien-YYYY-MM.xlsx`.

## Dữ liệu

Cần chỗ lưu yêu cầu: người gửi, ngày công, loại làm thêm hoặc sửa ngày, dự án, nội dung, giờ từ–đến, trạng thái chờ / nhận / không nhận, người duyệt, giờ admin chốt, lý do không nhận.

Không cộng giờ làm thêm từ lần chấm Tăng ca cũ vào lương nữa. Các lần tăng ca đã chấm trong tháng đang mở: chuyển thành yêu cầu chờ duyệt, để admin xem lại. Đây là quyết định của người viết thiết kế, tránh cộng sót hoặc cộng đôi.

SQL mới chạy trên Supabase trước khi dùng. Chưa chạy thì màn hình báo đúng file cần dán.

## Lương vòng này

- Nửa công sáng thứ 7 cộng 0,5 vào ngày công.
- Chỉ giờ làm thêm đã duyệt mới vào lương.
- Hệ số cuối tuần tạm bằng hệ số ngày thường.
- Chưa thêm gross, hỗ trợ, công thức lương mới.

## Không làm vòng này

- Setup lương gross và hỗ trợ từng người.
- Đổi công thức lương theo quy chế nhân sự chưa gửi.
- Bắt chọn gói việc khi xin làm thêm.
- Cho gửi yêu cầu sau khi chốt tháng.

## Cách đã chọn

Gắn vào tab Tổng kết tháng và Tháng của tôi.

Cách khác đã bỏ:

- Tách màn lương riêng: admin phải nhảy nhiều chỗ, trong khi quy chế lương chưa có.
- Chỉ xuất Excel, chưa duyệt trên app: trái yêu cầu làm thêm phải có note và được chấp nhận mới tính.

Người dùng bảo chọn giúp. Chọn cách gắn vào màn đang có.

## Phần để người làm tự quyết

- Tên bảng SQL và tên cột, miễn đủ các trường ở mục Dữ liệu.
- Cách vẽ bảng trên máy tính và thẻ trên điện thoại, miễn đọc được các cột đã nêu.
- Chuyển lần tăng ca cũ trong tháng đang mở thành yêu cầu chờ duyệt.
