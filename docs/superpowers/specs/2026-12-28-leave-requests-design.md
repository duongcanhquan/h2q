# Đơn xin nghỉ trên chấm công

Ngày: 2026-12-28

Người dùng đã chốt thiết kế này.

## Việc cần làm

Nhân sự đăng ký ngày nghỉ ngay trên **Chấm công**: từ ngày nào đến ngày nào, lý do gì. Hệ thống ghi nhận và ghi chú đó là ngày nghỉ trên bảng công. Admin xem được hôm nay ai nghỉ, tuần này và tuần sau ai đã đăng ký nghỉ. Ngày nghỉ có lương tự vào ô **Phép** trên bảng lương.

## Cách đã chọn

Thêm bảng đơn nghỉ riêng. Một đơn có thể kéo dài nhiều ngày, duyệt một lần, hủy một lần. Hệ thống trải đơn ra từng ngày khi hiện chấm công và khi tính lương.

Cách khác đã bỏ:
- Thêm loại nghỉ vào bảng yêu cầu làm thêm: bảng đó tính theo từng ngày và giờ, nghỉ 5 ngày thành 5 dòng phải duyệt 5 lần, dễ lẫn với luật một lần làm thêm mỗi ngày.
- Ghi ngày nghỉ thẳng vào bảng chấm công: bảng đó gắn công trình và dùng để tính công đi làm, trộn vào dễ sai công và lương, khó hủy.

## Dữ liệu

Bảng `leave_requests`:

- `worker_id`: người nghỉ.
- `date_from`, `date_to`: từ ngày, đến ngày. `date_to` không trước `date_from`.
- `part`: `ca_ngay`, `sang` hoặc `chieu`. `sang` và `chieu` chỉ cho đơn một ngày.
- `reason`: `phep_nam`, `hieu_hy`, `om`, `khong_luong`, `nghi_bu`.
- `note`: ghi chú, không bắt buộc.
- `sunday_date`: Chủ nhật đã làm, chỉ dùng cho `nghi_bu`, người duyệt chọn khi nhận.
- `status`: `cho`, `nhan`, `khong`, `huy`.
- `review_note`: lý do không nhận.
- `created_by`, `reviewed_by`, `reviewed_at`, `created_at`.

## Luật

Gửi và duyệt:
- Người tự gửi: đơn ở trạng thái `cho`.
- Người phụ trách nhân sự hoặc duyệt công nhập hộ: đơn `nhan` luôn. Dùng cho công nhân không có tài khoản.
- Người gửi tự hủy khi đơn còn `cho`.
- Người duyệt nhận, không nhận (bắt buộc ghi lý do) hoặc hủy đơn đã nhận.
- Không gửi đơn trùng ngày với đơn `cho` hoặc `nhan` của cùng người. Hai đơn nửa ngày `sang` và `chieu` cùng ngày thì không trùng.
- Tháng đã có dòng trong `attendance_closes` thì không duyệt, hủy hay nhập hộ cho ngày trong tháng đó.

Lý do và lương:

| Lý do | Lương |
|---|---|
| Phép năm | Có lương, cộng vào ô Phép |
| Hiếu hỷ | Có lương, cộng vào ô Phép |
| Nghỉ ốm | Không lương (bảo hiểm trả) |
| Nghỉ không lương | Không lương |
| Nghỉ bù | Không cộng vào Phép |

Nghỉ bù: Chủ nhật đã làm có nghỉ bù được tính công thường. Cộng thêm ngày nghỉ bù vào Phép sẽ trả hai lần. Khi nhận đơn nghỉ bù, người duyệt chọn Chủ nhật đã làm, hệ thống ghi vào `comp_rest` (`rest_date`, `sunday_date`) như nút **Nghỉ bù** hiện có. Đơn nghỉ bù nhiều ngày thì mỗi ngày cần một Chủ nhật, nên đơn nghỉ bù chỉ cho một ngày.

Đếm ngày nghỉ:
- Chỉ đếm ngày làm việc. Bỏ Chủ nhật và ngày trong `pay_holidays`.
- Thứ 7: khối văn phòng tính 0,5 ngày, các khối khác tính 1 ngày.
- Nghỉ `sang` hoặc `chieu`: 0,5 ngày.
- Khối quản trị lương cố định: vẫn ghi nhận và hiện ngày nghỉ, không đổi lương.

Nối sang chấm công:
- Ngày có đơn `nhan` không tính là thiếu chấm. Ghi chú ngày hiện lý do và buổi, ví dụ "Nghỉ phép năm · cả ngày".
- Ngày có đơn nghỉ mà vẫn chấm đủ ca: tính công đi làm, không cộng phép ngày đó, hiện dấu "Nghỉ mà có chấm" để người duyệt xem lại.
- Nghỉ nửa ngày và chấm nửa ca cùng ngày: nửa công đi làm cộng nửa ngày nghỉ.

Nối sang lương:
- Số Phép tự tính = ngày lễ không đi làm + ngày nghỉ có lương đã nhận trong tháng.
- Người tính lương đã lưu số Phép tháng đó thì dùng số đã lưu, như hiện nay.

## Màn hình

Tab **Của tôi** trong Chấm công:
- Nút **Xin nghỉ** mở form: từ ngày, đến ngày, buổi (chỉ hiện khi một ngày), nút chọn lý do, ghi chú.
- Dưới form hiện số ngày sẽ tính, ví dụ "Nghỉ 2,5 ngày làm việc".
- Danh sách đơn của tôi: Chờ duyệt, Đã nhận, Không nhận kèm lý do, Đã hủy. Đơn chờ có nút **Hủy**.

Tab mới **Ngày nghỉ** trong Chấm công, cho admin, nhân sự và duyệt công:
- Nút **Hôm nay**, **Tuần này**, **Tuần sau**. Liệt kê ai nghỉ, gom theo từng ngày: tên, buổi, lý do. Gồm đơn `nhan` và đơn `cho` (ghi rõ chờ duyệt).
- Mục **Chờ duyệt**: mỗi đơn có **Nhận** và **Không nhận**. Đơn nghỉ bù có ô chọn Chủ nhật đã làm.
- Mục **Nhập hộ**: chọn người, ngày, buổi, lý do, ghi chú. Lưu là nhận luôn.
- Danh sách đơn đã nhận trong tháng, có **Hủy đơn** khi tháng chưa chốt.

Tổng kết tháng:
- Bảng **Nhân viên** và cửa sổ từng người hiện ngày nghỉ với lý do và buổi.
- Bảng **Tổng hợp** thêm hai số: **Nghỉ có lương**, **Nghỉ không lương**.
- File Excel tháng ghi lý do nghỉ vào ô ngày đó.

Nút trên điện thoại cao 48px, các nút lý do bấm chọn, không dùng ô sổ.

## Quyền

Khóa bằng RLS, như `staff_claims`:
- Nhân sự đọc đơn của mình, gửi đơn cho mình với `status = 'cho'`, hủy đơn của mình khi còn `cho`.
- Admin, `nhan_su`, `duyet_cong` đọc mọi đơn, nhập hộ, duyệt, hủy.

## SQL

- `20261228100000_leave_requests.sql`: file gốc cho cơ sở mới.
- `20261228101000_run_leave_requests.sql`: dán trên Supabase đang chạy.

Chưa dán SQL: màn Ngày nghỉ và form Xin nghỉ báo cần dán file `20261228101000_run_leave_requests.sql`. Chấm công và lương khác vẫn chạy.

## Cấu trúc code

- `src/lib/construction/leave.ts`: đếm ngày theo khối, trải đơn ra từng ngày, phân loại có lương, kiểm tra trùng. Không phụ thuộc giao diện hay Supabase.
- `src/app/api/attendance/leave/route.ts`: GET đơn theo khoảng ngày; POST gửi, nhập hộ, nhận, không nhận, hủy.
- Màn: form trong `MineClock.tsx`; tab mới trong `ClockDesk.tsx` dùng thành phần mới `LeaveBoard.tsx`.
- `api/attendance/month`, `api/attendance/month/xlsx`, `api/payroll` đọc đơn `nhan` để ghi chú ngày, bỏ thiếu chấm và tính Phép.

## Kiểm thử

- `leave.test.ts`: đếm ngày bỏ Chủ nhật và lễ, thứ 7 văn phòng 0,5, nửa ngày 0,5, trùng đơn, sáng và chiều cùng ngày không trùng, nghỉ mà chấm đủ ca không cộng phép, chỉ phép năm và hiếu hỷ có lương.
- `gate-sql.test.ts`: file SQL có bảng, RLS, chặn tháng đã chốt, file run giống file gốc.
- `screen-copy.test.ts`: nút Xin nghỉ, tab Ngày nghỉ, nút Hôm nay / Tuần này / Tuần sau, báo dán SQL.
- Chạy `npm test`, `tsc`, `npm run build`.

## Không làm lần này

- Số ngày phép năm còn lại của từng người.
- Thông báo Zalo hoặc email.
- Đính kèm giấy bác sĩ.
