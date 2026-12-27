# Chấm công, nhân sự, lương và phân quyền H2Q

Ngày: 2026-12-27

Tài liệu này thay bản tổng kết tháng nhân viên cùng ngày. Quy chế lương lấy từ file đặc tả 2026.1 ngày 27/12/2026, rồi chỉnh theo các điểm đã chốt với người dùng.

## Việc cần làm

Hệ thống phải chấm công, duyệt ngày nghỉ và giờ làm thêm, setup từng người, rồi tính lương theo công thức đã cài. Mọi số và hệ số nằm trên màn hình cài đặt. Mặc định theo luật. Nhà máy và công trình xây dựng đổi được khi cách làm khác luật.

Phiếu lương PDF làm sau, khi có mẫu. Vòng này vẫn phải tính đủ các khoản để sau này đổ vào phiếu.

## Rà soát hệ thống hiện tại

Những chỗ đã dùng được, giữ lại:

- Nhân viên tự chấm vào ca và tan ca trên điện thoại.
- Công nhân hiện trường được kỹ sư chấm Có mặt hoặc Vắng.
- Admin sửa công, phủ quyết dòng sai, chốt tháng.
- Hồ sơ người đã có lương tháng hoặc ngày, ngày vào làm, giấy tờ.
- Màn Người dùng đã có ô chức năng theo nhóm.

Những chỗ chưa đủ, phải sửa:

- Admin hiện có đủ mọi quyền. Chưa có superadmin. Màn phân quyền đang một danh sách ô, chưa chia khu vực rõ, chưa có dòng việc được làm dưới từng ô.
- Chấm công tự ghi tăng ca ngay, không bắt ghi việc và dự án, không chờ duyệt.
- Thứ 7 đang tính như ngày thường. Chưa tách khối văn phòng và khối kỹ thuật.
- Tổng kết tháng là danh sách từng ngày. Ô tổng chỉ có số người, ngày công, thiếu chấm, giờ tăng ca. Chưa có bảng một dòng một người. Chưa xuất Excel chấm công nhân viên.
- Nhân viên chưa xin sửa ngày, chưa xin làm thêm.
- Hồ sơ lương chỉ có một mức lương, ngày công chuẩn, hai hệ số tăng ca. Chưa có loại hợp đồng, thử việc, P1/P2/P3, BHXH, thuế, hệ số K.
- Chưa có lịch ngày lễ và ngày phép hưởng lương.
- Lương đang tính một công thức đơn cho mọi người trong danh sách. Chưa có cửa sổ làm lương theo bước. Chưa tách nhân viên công ty với công nhân hiện trường.
- Hướng dẫn sử dụng vẫn bảo bấm Tăng ca vào và Kết thúc tăng ca.

## Thứ tự làm

1. Phân quyền và superadmin.
2. Hồ sơ nhân sự và cài đặt lương.
3. Chấm công, xin làm thêm, xin sửa ngày, tổng kết tháng, Excel.
4. Cửa sổ làm lương: lấy công đã duyệt, tính, rà soát, chốt.
5. Phiếu PDF khi có mẫu.

Không tính lương khi tháng chấm công chưa chốt. Không chốt tháng khi còn yêu cầu chờ duyệt.

## Hai nhóm người

App đang tách hai nhóm. Giữ tách như vậy.

- Nhân viên công ty: tự chấm. Gồm người có tài khoản chấm công, kỹ sư, văn phòng. Áp dụng khối, xin làm thêm, xin sửa ngày, hồ sơ 3P, BHXH, thuế, cửa sổ lương mới.
- Công nhân hiện trường: kỹ sư chấm Có mặt hoặc Vắng. Giữ cách chấm hiện nay. Lương giữ công thức tháng hoặc ngày đang chạy, cho đến khi nhân sự gắn loại hợp đồng Thời vụ. Khi đã gắn Thời vụ thì trả theo đơn giá ngày nhân số công đã chấm.

Tổng kết tháng vẫn có hai tab Nhân viên và Công nhân. Excel gửi kế toán vòng này là file nhân viên. Công nhân xuất theo bảng hiện có nếu kế toán cần.

## Quy trình tháng

```
Nhân viên chấm vào / tan
        |
        v
Xin làm thêm hoặc xin sửa ngày  -->  Người có quyền duyệt công
        |
        v
Tổng kết tháng + Excel
        |
        v
Chốt chấm công
        |
        v
Kỳ lương: nhập K, phép, ngày hiện trường, tạm ứng, thưởng
        |
        v
Tính tự động --> rà soát, sửa --> chốt lương
        |
        v
Phiếu PDF (làm sau)
```

Kỳ công từ ngày 01 đến cuối tháng. Chốt chấm công ngày 01-03 tháng sau. Trả lương ngày 10-15 tháng sau. Các mốc ngày này nằm trong cài đặt, sửa được.

## Chấm công nhân viên

### Ca chính

- Mỗi người mỗi ngày một lần vào, một lần tan.
- Không có giờ vào: Vắng.
- Có vào, chưa tan: vào từ 17:00 thì Vắng, còn lại Nửa ngày.
- Ở lại dưới 30 phút, hoặc giờ ra không sau giờ vào: Vắng.
- Vào từ 11:30: tối đa Nửa ngày.
- Ngày thường và thứ 7 khối kỹ thuật: đủ ca khi vào trước 11:30, ở lại ít nhất 30 phút, tan từ 16:30.
- Chủ nhật làm đủ giờ ca chính: tính công ngày đó. Nghỉ thứ 2 làm Chủ nhật vẫn được. Không cần lịch đổi ngày riêng.

Mốc 11:30, 16:30, 17:00 và 30 phút nằm trong cài đặt, sửa được.

### Thứ 7 theo khối

Mỗi người có ô Khối: Văn phòng hoặc Kỹ thuật. Superadmin hoặc người có quyền nhân sự chọn lúc nhận việc. Người chưa chọn khối: hệ thống nhắc, chưa chốt tháng người đó.

- Văn phòng: vào trước 11:30 và tan đến 11:30 thì nửa công, vẫn vào lương. Vào từ 11:30 thì không tính công ca chính. Chiều làm tiếp thì xin làm thêm.
- Kỹ thuật: thứ 7 tính như ngày thường, đủ giờ thì 1 công. Tối làm thêm thì xin làm thêm.

### Làm thêm giờ

- Bỏ nút Tăng ca và Hết tăng ca.
- Mọi lần làm thêm giờ: nhân viên bấm Xin làm thêm, ghi ngày, dự án, làm gì, giờ từ-đến.
- Không bắt chọn gói việc.
- Người duyệt được sửa giờ lúc chấp nhận.
- Chỉ giờ đã chấp nhận mới vào tổng kết và lương.
- Không nhận thì ghi lý do ngắn.
- Giờ từ 22:00 đến 06:00 trên yêu cầu đã duyệt là giờ đêm.

### Làm thêm ngày

Đây là ngày công, khác giờ làm thêm buổi tối.

- Công thường trong tháng không vượt ngày công chuẩn.
- Phần công vượt chuẩn, hoặc Chủ nhật không có nghỉ bù, là ngày làm thêm.
- Người duyệt công đánh dấu nghỉ bù trên ngày nghỉ trong tuần, gắn với Chủ nhật đã làm. Có nghỉ bù thì Chủ nhật đó tính công thường, không nhân hệ số Chủ nhật.
- Không đánh dấu nghỉ bù và tổng công vượt chuẩn: Chủ nhật vào ngày làm thêm cuối tuần.
- Làm ngày lễ trong danh sách: ngày đó là ngày làm thêm lễ. Không cộng thêm một ngày phép cho cùng ngày đó.

### Xin sửa ngày

- Nhân viên chọn ngày, ghi lý do, ghi giờ đúng nếu biết.
- Có giờ đúng: chấp nhận thì hệ thống sửa ngày đó.
- Chỉ có lý do: người duyệt điền giờ vào-ra rồi mới chấp nhận.
- Không đè ngày đã sửa tay, trừ khi người duyệt xác nhận sửa.

### Tổng kết và Excel

Người có quyền duyệt công mở Tổng kết tháng, tab Nhân viên, thấy bảng một dòng một người, kể cả người chưa chấm.

Cột: tên, khối, công, nửa công, thứ 7, Chủ nhật, làm thêm giờ đã duyệt, ngày làm thêm, chờ duyệt, thiếu chấm.

Nút Tải Excel. File `cham-cong-nhan-vien-YYYY-MM.xlsx`.

Hai sheet:

1. Tổng hợp: một dòng một nhân viên, gồm cả người chưa chấm. Cột họ tên, khối, công, nửa công, sáng thứ 7, Chủ nhật, nghỉ bù, giờ làm thêm đã duyệt, ngày làm thêm, giờ chờ duyệt, ngày thiếu chấm, ghi chú.
2. Chi tiết: một dòng một ngày. Cột họ tên, ngày, thứ, vào, ra, công, làm thêm đã duyệt, dự án, nội dung làm thêm, yêu cầu sửa, trạng thái duyệt.

Tăng ca cũ trong tháng chưa chốt chuyển thành yêu cầu chờ duyệt.

Admin sửa công trực tiếp như hiện nay vẫn giữ. Yêu cầu của nhân viên là đường thêm.

## Nhân sự

Hồ sơ từng người chia khối rõ, mỗi khối một tiêu đề:

- Việc: họ tên, điện thoại, chức danh, khối, vị trí.
- Hợp đồng: Chính thức, Thử việc, Thời vụ. Ngày nhận việc. Ngày hết thử việc. Thử việc mặc định 60 ngày, sửa được.
- Lương: P1, ăn ca, lưu động/ngày, điện thoại, trách nhiệm, P3, lương thử việc, đơn giá thời vụ, ở camp hay không, tham gia BHXH, số người phụ thuộc, cam kết 08.
- Giấy tờ: CCCD, ngày sinh, địa chỉ, người liên hệ, giấy an toàn.

Hết hạn thử việc: hệ thống nhắc. Người có quyền nhân sự xác nhận chuyển sang chính thức. Không tự đổi lương khi chưa xác nhận.

Năm người mẫu trong quy chế dùng để đối chiếu công thức, không tự ghi đè hồ sơ đang có.

Hồ sơ lương lưu lịch sử theo ngày hiệu lực. Đổi P1 giữa tháng thì kỳ đó tính theo ngày hiệu lực.

## Cài đặt lương

Màn Cài đặt lương chia khu vực. Mỗi khu một tiêu đề. Mỗi dòng một số, có nhãn ngắn và giá trị đang dùng.

- Kỳ công: ngày công chuẩn mặc định 26, chọn được 25 hoặc 26. Giờ một ngày mặc định 8.
- Ca: giờ vào chuẩn, mốc nửa buổi, mốc đủ ca, mốc vắng muộn.
- Làm thêm: chế độ mặc định Theo luật. Chọn được Mức thường, Theo luật, Mức riêng. Nền đơn giá: P1, P1+P3, Gross, hoặc đơn giá khoán.
- Phụ cấp: trần ăn ca miễn thuế mặc định 1.200.000. Mức lưu động 150.000 / 200.000 / 300.000. Bật phụ cấp lưu động ngày làm thêm.
- BHXH: 10,5% người lao động, 21,5% công ty, sàn vùng I 5.310.000. Các số này sửa được.
- Thuế: giảm trừ bản thân 15.500.000, người phụ thuộc 6.200.000, biểu 5 bậc 2026. Sửa được.
- Ngày lễ: danh sách ngày lễ trong năm.
- Thứ 7: khối văn phòng nửa buổi, khối kỹ thuật đủ ngày. Đổi được.

Từng người được ghi đè chế độ làm thêm và đơn giá riêng.

## Công thức lương nhân viên

Ngày công chuẩn lấy từ cài đặt, mặc định 26.

Công tính lương = công đi làm đã duyệt + phép năm hoặc lễ hưởng lương.

Ngày lễ trong danh sách, người đang làm việc, không đi làm: cộng một ngày phép/lễ hưởng lương. Người có quyền tính lương được sửa số ngày phép tháng đó.

Ngày hiện trường:

- Khối kỹ thuật: mỗi ngày chấm có công là một ngày hiện trường, trừ khi hồ sơ ghi ở camp.
- Khối văn phòng: mặc định 0. Người tính lương nhập số ngày hiện trường nếu người đó đi công trình.
- Người tính lương được sửa số ngày hiện trường trước khi chốt.

Lương chính:

- Chính thức: P1, ăn ca, điện thoại, trách nhiệm, P3 nhân tỷ lệ công và hệ số K từ 0.0 đến 1.3. Lưu động theo ngày hiện trường, bằng 0 nếu ở camp. Lỗi an toàn trừ qua K, không trừ P1.
- Thử việc: lương thử việc nhân tỷ lệ công.
- Thời vụ: đơn giá ngày nhân số công.

Công thức chính thức theo quy chế:

- P1 thực = P1 × (công đi làm + phép/lễ) / ngày công chuẩn
- Ăn ca = mức ăn ca × công đi làm / ngày công chuẩn
- Lưu động = 0 nếu ở camp, không thì mức ngày × số ngày hiện trường
- Điện thoại và trách nhiệm = (điện thoại + trách nhiệm) × công đi làm / ngày công chuẩn
- P3 = P3 định mức × công đi làm / ngày công chuẩn × K

Làm thêm:

- Giờ làm thêm đã duyệt, tách ngày thường, Chủ nhật, lễ, đêm.
- Ngày làm thêm đã duyệt, tách ngày thường vượt chuẩn, Chủ nhật, lễ.
- Hệ số lấy từ chế độ đã cài. Mặc định Theo luật: ngày thường 150%, Chủ nhật 200%, lễ 300% cộng thêm 100% lương ngày lễ nếu ngày đó chưa nằm trong phép/lễ, tổng hưởng 400% khi đi làm ngày lễ. Đêm cộng theo cài đặt: làm đêm thường +30%, làm thêm ban đêm cộng thêm +20%.
- Nền đơn giá mặc định P1. Thử việc dùng lương thử việc làm nền. Thời vụ dùng đơn giá ngày làm nền ngày, đơn giá ngày chia 8 làm nền giờ.
- Phần OT vượt 100% được tách miễn thuế.
- Ngày làm thêm tại hiện trường vẫn cộng lưu động nếu cài đặt đang bật.

Khấu trừ chính thức: BHXH 10,5% trên P1, thuế lũy tiến sau giảm trừ. Thử việc và thời vụ: từ 2.000.000 một lần thì 10%, trừ khi có cam kết 08.

Thực lĩnh = tổng thu nhập - BHXH người lao động - thuế - tạm ứng - bồi thường.

Công ty đóng BHXH 21,5% trên P1, hiện trên bảng chi phí, không trừ vào thực lĩnh.

Thiếu hồ sơ lương thì không bịa số. Dòng người đó báo thiếu, không đưa vào tổng chi.

## Cửa sổ làm lương

Màn Lương đi từng bước, không nhảy cóc:

1. Chấm công đã chốt.
2. Nhập ngày phép, ngày hiện trường, hệ số K, tạm ứng, thưởng, bồi thường.
3. Bấm Tính lương. Hệ thống tính lại toàn bộ theo cài đặt và hồ sơ.
4. Rà soát từng người. Sửa khoản tháng này, không sửa công thức chung tại đây.
5. Người có quyền chốt lương khóa kỳ.
6. Xuất Excel bảng lương. PDF làm sau.

Kỳ đã chốt không tính lại, trừ khi superadmin mở khóa và ghi lý do.

Công nhân hiện trường chưa gắn Thời vụ vẫn hiện trên màn Lương, tính theo công thức tháng hoặc ngày cũ, để không mất số đang chạy.

## Phân quyền

Màn Người dùng, tab Phân quyền, chia khu vực. Mỗi khu một tiêu đề. Từng ô có tên ngắn và một dòng việc được làm. Dễ đọc, dễ tick. Điện thoại xếp dọc, nút đủ lớn. Không còn một lưới ô dàn đều không tiêu đề.

Khu vực trên màn tick:

- Hệ thống: Superadmin.
- Hiện trường: Thi công, Xác nhận số, Quản lý công trình, Báo giá, An toàn.
- Nhân sự: Hồ sơ người, Duyệt công.
- Lương: Cài đặt lương, Tính lương, Chốt lương.
- Kế toán: Kế toán viên, Kế toán trưởng.

Quyền:

- Superadmin: toàn hệ thống. Tạo admin. Sửa cài đặt lương. Mở khóa kỳ lương. Tick quyền cho admin khác.
- Admin: chỉ các ô được superadmin tick. Không mặc định đủ quyền.
- Các ô cũ giữ: thi công, kiểm soát, quản lý, báo giá, kế toán, kế toán trưởng, nhân sự, an toàn.
- Ô mới: Cài đặt lương, Duyệt công, Tính lương, Chốt lương.

Mặc định đề xuất khi tick sẵn cho từng vai:

- Nhân sự: hồ sơ người, duyệt công, xem tổng kết.
- Kế toán: xem bảng lương, ghi sổ, không đổi công thức.
- Kế toán trưởng: tính lương, rà soát.
- Superadmin: chốt lương và cài đặt, trừ khi đã giao ô đó.

Tài khoản đang là admin chuyển thành superadmin khi đưa lên, để không ai mất quyền. Sau đó superadmin hạ từng người và tick ô.

Không tự tick quyền cho mình. Không sửa superadmin nếu mình không phải superadmin. Ô Superadmin chỉ superadmin tick.

## Màn hình phải gọn

- Mỗi màn một việc chính.
- Chia khối: Việc, Hợp đồng, Lương, Giấy tờ. Cài đặt: Ca, Công, Làm thêm, BHXH, Thuế, Lễ. Phân quyền: Hệ thống, Hiện trường, Nhân sự, Lương, Kế toán.
- Ít chữ. Nhãn ngắn. Số liệu đọc được ngay.
- Điện thoại: nút to, chữ to, giống màn chấm công hiện tại.
- Cập nhật hướng dẫn sử dụng: bỏ câu tăng ca, thêm xin làm thêm, xin sửa ngày, duyệt, cài đặt lương.

## Kiểm cho đúng

Phải có bài tính sẵn cho:

- Văn phòng thứ 7 nửa công.
- Kỹ thuật thứ 7 đủ công.
- Làm thêm chưa duyệt không vào lương.
- Chủ nhật có nghỉ bù tính công thường.
- Chủ nhật vượt công chuẩn, không nghỉ bù, tính ngày làm thêm.
- Làm ngày lễ theo luật: hưởng 400%.
- Thử việc, thời vụ, chính thức.
- BHXH và thuế một người mẫu gross 17 triệu, P1 6,5 triệu.
- Ba chế độ làm thêm của người mẫu: 2 ngày Chủ nhật + 10 giờ ngày thường, khớp bảng kiểm thử trong quy chế, sau khi đổi ngày công chuẩn về 25 cho bài đó.
- Đổi ngày công chuẩn 25 và 26 thì đơn giá đổi theo.
- Đổi chế độ làm thêm thì tiền làm thêm đổi theo.
- Công nhân chưa gắn Thời vụ vẫn ra lương theo công thức cũ.

Sai một bài thì không chốt là xong.

## Không làm vòng này

- Phiếu lương PDF.
- Tự chuyển thử việc sang chính thức khi chưa có người xác nhận.
- Bắt chọn gói việc khi xin làm thêm.
- Gửi yêu cầu sau khi chốt tháng.
- Đổi cách chấm công nhân hiện trường.

## Cách đã chọn

Làm trên các màn đang có: Chấm công, Tổng kết tháng, Người, Lương, Người dùng. Thêm màn Cài đặt lương. Tách superadmin khỏi admin. Giữ hai nhóm nhân viên và công nhân.

Cách khác đã bỏ:

- Khóa cứng số theo luật: trái yêu cầu nhà máy và công trình phải cài được.
- Giữ admin cũ đủ mọi quyền: trái yêu cầu superadmin giao từng ô.
- Tính lương khi chấm công chưa duyệt xong: số gửi kế toán còn giờ treo.
- Áp công thức 3P ngay cho mọi công nhân hiện trường: hồ sơ công nhân hiện chưa có P1/P2/P3, dễ ra lương 0.

## Phần để người làm tự quyết

- Tên bảng SQL và tên cột, miễn đủ các trường đã nêu.
- Cách vẽ bảng máy tính và thẻ điện thoại, miễn đọc được các cột đã nêu, miễn màn tick chia khu vực như trên.
- Chuyển tăng ca cũ thành yêu cầu chờ duyệt.
- Công nhân hiện trường giữ công thức tháng hoặc ngày cũ cho đến khi gắn Thời vụ.
- Ngày hiện trường: khối kỹ thuật đếm ngày chấm có công; khối văn phòng mặc định 0; người tính lương sửa được.
- Nghỉ bù: người duyệt công đánh dấu trên ngày nghỉ trong tuần.
- Thử việc lấy lương thử việc làm nền làm thêm. Thời vụ lấy đơn giá ngày.
- Làm ngày lễ theo luật: 300% cộng 100% lương ngày lễ.
- Năm người mẫu chỉ dùng để kiểm công thức, không tự ghi vào hồ sơ thật.
