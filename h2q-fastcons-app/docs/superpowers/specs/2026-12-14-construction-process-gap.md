# Spec: khép quy trình thi công H2Q FastCons

Ngày: 2026-12-14

H2Q FastCons là sổ hiện trường của nhà thầu. Spec này chỉ thêm những gì Nghị định 06/2021/NĐ-CP và hồ sơ thanh toán hợp đồng xây dựng đòi hỏi, mà app chưa làm. Không làm lại phần đã chạy.

Căn cứ đã đọc:

- Nghị định 06/2021/NĐ-CP: Điều 11 trình tự quản lý thi công, Điều 17 quản lý khối lượng, Điều 18 quản lý tiến độ, Điều 21 nghiệm thu công việc, Phụ lục IIa nhật ký thi công.
- Công văn 4102/BXD-KTXD ngày 26/10/2023: khối lượng đưa vào thanh toán là khối lượng đã được giám sát xác nhận.

## Đã có, giữ nguyên

| Bước quy trình | Chỗ trong app |
| --- | --- |
| Danh sách công trình, phân công được vào / phụ trách. Quyền làm việc là ô chức năng, xem `2026-12-14-duties.md` | `projects`, `project_members`, `profiles` |
| Hạng mục WBS và dự toán (mã, đơn vị, khối lượng, đơn giá) | `tasks`, `boq_items`, `boq_headers` |
| Nhật ký: thời tiết, hiện trường, an toàn, nhân công, máy, ảnh, GPS | `diaries` |
| Phiếu thực hiện và phiếu nghiệm thu, chặn khai vượt mức ở mức cảnh báo | `measurements.entry_kind`, `over_limit` |
| Duyệt nhiều cấp, từ chối bắt buộc có lý do, nghiệm thu mới được `certified` | `decide_measurement` |
| Phát sinh có trạng thái Nháp / Trình / Duyệt / Từ chối | `scope_changes` |
| Kho nhập, xuất, chuyển; tồn tính từ dòng phiếu | `post_stock_move` |
| Thầu phụ, hợp đồng giao thầu, tỷ lệ giữ lại | `work_orders.retention_percent` |
| Điểm danh Có mặt / Vắng / Nửa ngày | `attendance` |
| Hồ sơ ảnh và tệp theo loại | `documents` |

## Còn thiếu so với quy trình

1. Tiến độ theo hạng mục (ngày bắt đầu, ngày kết thúc, trễ hay đúng hạn). Điều 18 yêu cầu theo dõi tiến độ theo giai đoạn và điều chỉnh khi chậm. App chỉ có ngày của cả công trình.
2. Biên bản nghiệm thu. Điều 21 yêu cầu biên bản: tên việc, thời gian, địa điểm, kết luận chấp nhận hay không, việc tiếp theo, yêu cầu sửa, người ký. Nghiệm thu phải xong trong 24 giờ kể từ khi nhà thầu đề nghị. App chỉ có trạng thái phiếu.
3. Hồ sơ thanh toán đợt. Chỉ khối lượng nghiệm thu đã chứng nhận, và phát sinh đã duyệt, mới được đưa vào thanh toán. App chưa có đợt thanh toán.
4. Nhật ký chưa tách sự cố và cách xử lý. Phụ lục IIa yêu cầu mô tả sự cố, hư hỏng, tai nạn và biện pháp khắc phục.
5. Phiếu kho ghi sổ ngay khi lưu, chưa có bước duyệt trước khi tồn thay đổi.
6. Nghiệm thu và thanh toán chưa gắn với hợp đồng thầu phụ, nên giữ lại của thầu phụ chưa trừ được trên một hồ sơ.
7. Chưa có một trang báo cáo: kế hoạch, đã làm, đã nghiệm thu, đang trễ, tiền đợt thanh toán.
8. Chưa xuất được dự toán và hồ sơ thanh toán ra Excel để gửi chủ đầu tư, chưa nhập được bảng dự toán từ Excel.

## Không làm

- FaceID và chấm công tự động. Nghị định không yêu cầu. Điểm danh thủ công đã có.
- Sổ kế toán chi tiết có tài khoản đối ứng. Sổ quỹ tiền mặt và sổ công văn nằm ở spec riêng `2026-12-14-cash-and-letters.md`.
- Kéo thả thanh Gantt. Tiến độ là bảng hạng mục kèm thanh ngày, đủ để thấy trễ.

Các file báo cáo và phân quyền đang import `@/lib/auth/permissions` trong khi file đó không tồn tại. Không xây tính năng mới trên các route đó. Báo cáo mới dùng `requireUser` như các API đang chạy.

## Quy tắc chung

- Tiền Việt Nam đồng, làm tròn số nguyên bằng `Math.round`.
- Ngày tiến độ là lịch `YYYY-MM-DD`, so sánh theo ngày, không theo giờ.
- Cửa sổ 24 giờ nghiệm thu tính bằng mili giây: `quyết định - lúc tạo phiếu <= 24 * 60 * 60 * 1000` thì còn trong hạn. Đúng 24 giờ vẫn trong hạn. Lớn hơn 24 giờ là trễ hạn.
- Đồng hồ chạy từ `measurements.created_at` đến `measurements.approved_at`. Phiếu được gửi lúc tạo.
- Người ký lấy `profiles.full_name`, nếu trống thì lấy email.
- Ngôn ngữ nút và tên trang là tiếng Việt, trùng tên menu.

## Đợt 1 — khép chuỗi nghiệm thu và thanh toán

### Tiến độ hạng mục

Thêm vào `tasks`: `planned_start`, `planned_end`, `actual_start`, `actual_end`, tất cả `date` và được phép trống.

Hàm `scheduleMark(task, today)` trả `{ mark, lateDays }`:

| Điều kiện | mark | lateDays |
| --- | --- | --- |
| Không có `planned_end` | `chua_len_kh` | 0 |
| Có `actual_end` | `xong` | số ngày `actual_end` sau `planned_end`, nhỏ nhất là 0 |
| `today` sau `planned_end` | `tre` | số ngày `today` sau `planned_end` |
| Còn lại, kể cả `today` bằng `planned_end` | `dung_han` | 0 |

Trang **Tiến độ** liệt kê hạng mục của công trình đang chọn. Mỗi dòng có bốn ô ngày và một thanh từ `planned_start` đến `planned_end`. Dòng `tre` có nhãn **Trễ**. Không có ngày kết thúc thì nhãn **Chưa lập kế hoạch**, không gọi là trễ.

### Biên bản nghiệm thu

Bảng `acceptance_acts`, một dòng cho một phiếu:

- `measurement_id` duy nhất
- `project_id`, `requested_at`, `decided_at`
- `result`: `chap_nhan` hoặc `khong_chap_nhan`
- `conclusion`, `repair_request`, `next_work_allowed`
- `signer_contractor`, `signer_supervisor`, `signer_subcontractor` (được trống)
- `place_text`, `within_24h`

Chỉ tạo biên bản khi phiếu `entry_kind = nghiem_thu` đã có quyết định cuối: duyệt xong (`certified = true`) hoặc bị từ chối. Duyệt cấp giữa, và mọi phiếu thực hiện, không tạo biên bản.

Kết luận mặc định khi chấp nhận: `Chấp nhận nghiệm thu`. Khi từ chối: lý do từ chối đã có trên phiếu. `next_work_allowed` đúng khi chấp nhận, sai khi từ chối.

### Hồ sơ thanh toán

Bảng `payment_certificates`: `project_id`, `code` dạng `TT-00001`, `period_from`, `period_to`, `status` gồm `draft`, `submitted`, `confirmed`, `gross`, `retention_percent`, `retention_amount`, `net`.

Bảng `payment_lines`: `certificate_id`, `measurement_id` hoặc `scope_change_id`, `source` là `nghiem_thu` hoặc `phat_sinh`, `description`, `qty`, `rate`, `amount`.

Được đưa vào hồ sơ khi:

- Phiếu nghiệm thu đã `certified`, và chưa nằm trên hồ sơ nào có trạng thái khác `cancelled`. Đợt 1 không có trạng thái `cancelled`; một phiếu chỉ nằm trên một hồ sơ.
- Phát sinh có `status = Approved`, và chưa nằm trên hồ sơ nào. Phát sinh Nháp, Trình, Từ chối không được chọn.
- Phiếu thực hiện không được chọn.

`certificateTotals(amounts, retentionPercent)`:

- `gross` là tổng `amount`.
- Nếu `gross > 0` thì `retention_amount = Math.round(gross * retentionPercent / 100)`, ngược lại `retention_amount = 0`.
- `net = gross - retention_amount`.
- `retentionPercent` nằm từ 0 đến 100.

Không xác nhận hồ sơ khi chưa có dòng. Xác nhận chuyển `draft` thành `confirmed`. `submitted` là đã trình, chưa chốt.

### Nhật ký

Thêm `incident_note` và `remedy_note` trên `diaries`. Form nhật ký có hai ô **Sự cố** và **Cách xử lý**. Để trống nếu ngày đó không có sự cố.

## Đợt 2 — kho, thầu phụ, báo cáo, Excel

Làm sau khi đợt 1 chạy được. Không bắt đầu đợt 2 trong cùng lúc với đợt 1.

- Phiếu kho thêm `status`: `draft` hoặc `posted`. Dòng cũ là `posted`. Tồn chỉ cộng dòng `posted`. Lưu mới để `draft` cho đến khi bấm **Ghi sổ**.
- Phiếu nghiệm thu được phép gắn `work_order_id`. Hồ sơ thanh toán thầu phụ dùng cùng bảng hồ sơ, thêm `party = thau_phu` và `work_order_id`, trừ giữ lại theo `work_orders.retention_percent`.
- Trang **Báo cáo** theo công trình: thành tiền kế hoạch, thành tiền đã duyệt thực hiện, thành tiền đã nghiệm thu, số hạng mục trễ, tiền `net` của hồ sơ đã xác nhận. API dùng `requireUser`.
- Xuất Excel dự toán và hồ sơ thanh toán. Nhập Excel dự toán theo cột mã, tên, đơn vị, khối lượng, đơn giá; trùng mã thì sửa khối lượng và đơn giá, không tạo mã trùng.
- Trang điều hành hiện số người **Có mặt** trong ngày từ `attendance`.

## Việc người dùng thấy

Menu **Văn phòng** thêm **Tiến độ** và **Thanh toán**. Điện thoại mở hai mục này trong **Mục khác**. Hướng dẫn sửa đúng tên nút mới.
