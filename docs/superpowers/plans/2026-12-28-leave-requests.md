# Đơn xin nghỉ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nhân sự gửi đơn nghỉ từ ngày đến ngày trên Chấm công, người duyệt nhận hoặc nhập hộ, ngày nghỉ hiện trên bảng công và ngày nghỉ có lương vào ô Phép.

**Architecture:** Bảng `leave_requests` khóa bằng RLS và trigger. Phần tính thuần nằm trong `src/lib/construction/leave.ts`. API `/api/attendance/leave` đọc và ghi đơn. Màn nhân sự là `LeaveMine.tsx` trong `MineClock`, màn người duyệt là `LeaveBoard.tsx` trong `ClockDesk`. Các route tháng, Excel, lương và tháng của tôi đọc đơn đã nhận.

**Tech Stack:** Next.js 16, React 19, Supabase, `node --test`.

Spec: `docs/superpowers/specs/2026-12-28-leave-requests-design.md`.

## Global Constraints

- Chữ trên màn hình tiếng Việt, câu khẳng định.
- Nút điện thoại cao tối thiểu 48px. Không dùng `<select>` trong `MineClock.tsx` và các màn đã có test cấm.
- Chưa dán SQL thì báo: dán file `20261228101000_run_leave_requests.sql`.
- Có lương: `phep_nam`, `hieu_hy`. Không lương: `om`, `khong_luong`. `nghi_bu` không cộng Phép, ghi `comp_rest`.
- Đếm ngày: bỏ Chủ nhật và `pay_holidays`; thứ 7 khối `van_phong` 0,5; `sang`/`chieu` 0,5.
- `sang`/`chieu` và `nghi_bu` chỉ cho đơn một ngày.
- Tháng có dòng `attendance_closes` thì không gửi, duyệt, hủy, nhập hộ.

---

### Task 1: Phần tính `leave.ts`

**Files:**
- Create: `h2q-fastcons-app/src/lib/construction/leave.ts`
- Test: `h2q-fastcons-app/src/lib/construction/leave.test.ts`

**Interfaces (Produces):**
- `LEAVE_REASONS: { id: LeaveReason; label: string; paid: boolean }[]`
- `type LeaveReason = "phep_nam" | "hieu_hy" | "om" | "khong_luong" | "nghi_bu"`
- `type LeavePart = "ca_ngay" | "sang" | "chieu"`
- `type LeaveRow = { id: string; worker_id: string; date_from: string; date_to: string; part: string; reason: string; note: string; status: string; sunday_date?: string | null; review_note?: string | null }`
- `isLeaveReason(v: string): v is LeaveReason`, `isLeavePart(v: string): v is LeavePart`
- `leaveReasonLabel(reason: string): string`, `leavePartLabel(part: string): string`, `leaveNote(reason: string, part: string): string`
- `leavePaid(reason: string): boolean`
- `leaveDayUnits(date: string, part: string, opts: { khoi?: string | null; holidays?: Iterable<string> }): number`
- `leaveDays(row: Pick<LeaveRow, "date_from" | "date_to" | "part">, opts): { date: string; units: number }[]`
- `leaveTotal(row, opts): number`
- `leaveOverlaps(a, b): boolean` trên `{ date_from, date_to, part }`
- `checkLeaveInput(input: { date_from: string; date_to: string; part: string; reason: string }): string` trả lỗi, rỗng là hợp lệ
- `leaveMonths(row): string[]` các kỳ `YYYY-MM` đơn chạm tới
- `leaveCounted(units: number, worked: number): number` = `max(0, min(units, 1 - worked))`
- `leaveClash(units: number, worked: number): boolean` = `worked > 0 && worked + units > 1`
- `leaveSplit(rows: LeaveRow[], opts: { khoi?; holidays?; from: string; to: string; workedOf?: (date: string) => number }): { paid: number; unpaid: number; byDate: Map<string, LeaveRow> }` chỉ tính đơn `nhan`
- `weekRange(today: string, which: "hom_nay" | "tuan_nay" | "tuan_sau"): { from: string; to: string }` tuần thứ 2 đến Chủ nhật
- `leaveByDay(rows: LeaveRow[], from: string, to: string): { date: string; rows: LeaveRow[] }[]` bỏ Chủ nhật, chỉ `cho` và `nhan`

- [ ] Viết `leave.test.ts`: Chủ nhật và lễ 0; thứ 7 văn phòng 0,5, kỹ thuật 1; sáng 0,5; đơn thứ 6 đến thứ 2 khối kỹ thuật = 3; trùng ngày; sáng và chiều cùng ngày không trùng; cả ngày trùng sáng; `nghi_bu` nhiều ngày báo lỗi; `sang` nhiều ngày báo lỗi; ngày đến trước ngày từ báo lỗi; `leaveCounted(1, 1) = 0`, `leaveCounted(0.5, 0.5) = 0.5`; `leaveClash(1, 1) = true`; `leaveSplit` chỉ tính `nhan`, phép năm vào `paid`, ốm vào `unpaid`, nghỉ bù không vào đâu; `weekRange("2026-12-28", "tuan_sau")` = `2027-01-04`..`2027-01-10`; `leaveByDay` bỏ Chủ nhật và đơn `khong`.
- [ ] Chạy `node --experimental-strip-types --test src/lib/construction/leave.test.ts`, thấy FAIL vì chưa có file.
- [ ] Viết `leave.ts`.
- [ ] Chạy lại, PASS.

### Task 2: SQL

**Files:**
- Create: `h2q-fastcons-app/supabase/migrations/20261228100000_leave_requests.sql`
- Create: `h2q-fastcons-app/supabase/migrations/20261228101000_run_leave_requests.sql`
- Modify: `h2q-fastcons-app/src/lib/construction/gate-sql.test.ts`
- Modify: `docs/HE_THONG.md`, `h2q-fastcons-app/supabase/README.md` (danh sách file)

Nội dung SQL: bảng `leave_requests` với các check ở Global Constraints; chỉ mục theo ngày và người; `grant select, insert, update`; RLS đọc (mình hoặc `is_admin()`/`nhan_su`/`duyet_cong`), thêm (mình với `status = 'cho'` hoặc người duyệt), sửa (người duyệt, hoặc mình khi đơn đang `cho`); trigger `leave_requests_guard` chặn tháng đã chốt và chặn người không duyệt sửa gì ngoài chuyển `cho` sang `huy`. File run giống file gốc, mở đầu "Dán toàn bộ file này".

- [ ] Viết test trong `gate-sql.test.ts`: có `create table if not exists public.leave_requests`, `enable row level security`, `attendance_closes`, `leave_requests_guard`, `'phep_nam'`, `date_from = date_to`, file run có "Dán toàn bộ file này".
- [ ] Chạy, FAIL.
- [ ] Viết hai file SQL, cập nhật danh sách file.
- [ ] Chạy, PASS.

### Task 3: API `/api/attendance/leave`

**Files:**
- Create: `h2q-fastcons-app/src/app/api/attendance/leave/route.ts`
- Modify: `h2q-fastcons-app/src/lib/supabase/database.types.ts` (bảng `leave_requests`)
- Test: `screen-copy.test.ts`

GET `?from&to`: người duyệt nhận mọi đơn chạm khoảng ngày kèm `worker_name`, danh sách người để nhập hộ; `?mine=1`: đơn của mình 90 ngày gần nhất trở đi, `khoi`, `holidays` một năm tới. POST `action`: `gui`, `nhap_ho`, `duyet` (`status` `nhan`/`khong`, `review_note`, `sunday_date`), `huy`. Kiểm `checkLeaveInput`, trùng đơn bằng `leaveOverlaps`, tháng chốt bằng `leaveMonths`. Nghỉ bù được nhận thì upsert `comp_rest`; hủy đơn nghỉ bù đã nhận thì xóa dòng `comp_rest` đó.

- [ ] Test màn: route có `checkLeaveInput`, `leaveOverlaps`, `attendance_closes`, `comp_rest`, `20261228101000_run_leave_requests.sql`, `canReviewAttendance`.
- [ ] FAIL, viết route, PASS.

### Task 4: Màn nhân sự `LeaveMine.tsx`

**Files:**
- Create: `h2q-fastcons-app/src/components/manage/LeaveMine.tsx`
- Modify: `h2q-fastcons-app/src/components/manage/MineClock.tsx` (tab thứ ba **Xin nghỉ**)
- Modify: `h2q-fastcons-app/src/app/api/attendance/mine/route.ts` (tháng của tôi ghi ngày nghỉ)

Form: từ ngày, đến ngày, buổi (chỉ khi một ngày), nút lý do, ghi chú, dòng "Nghỉ X ngày làm việc", nút **Gửi đơn nghỉ**. Danh sách đơn với trạng thái và **Hủy** khi chờ (hỏi `askConfirm`). Tháng của tôi: ngày có đơn `nhan` hiện lý do ở cột Công, không hiện thiếu chấm.

- [ ] Test màn: `MineClock` có `Xin nghỉ` và `<LeaveMine`; `LeaveMine` có `Gửi đơn nghỉ`, `ngày làm việc`, `leaveTotal`, `askConfirm`, không có `<select`; mine route có `leave_requests` và `leaveNote`.
- [ ] FAIL, viết, PASS.

### Task 5: Màn người duyệt `LeaveBoard.tsx`

**Files:**
- Create: `h2q-fastcons-app/src/components/manage/LeaveBoard.tsx`
- Modify: `h2q-fastcons-app/src/components/manage/ClockDesk.tsx` (tab **Ngày nghỉ** khi `canMonth`)

Nút **Hôm nay**, **Tuần này**, **Tuần sau** gọi `weekRange` rồi `leaveByDay`. Mục **Chờ duyệt** với **Nhận**, **Không nhận**, ô Chủ nhật đã làm cho nghỉ bù. Mục **Nhập hộ**. Danh sách đã nhận tháng này với **Hủy đơn**.

- [ ] Test màn: `ClockDesk` có `Ngày nghỉ` và `<LeaveBoard`; `LeaveBoard` có `Hôm nay`, `Tuần này`, `Tuần sau`, `Nhập hộ`, `Không nhận`, `Chủ nhật đã làm`, `weekRange`, `leaveByDay`.
- [ ] FAIL, viết, PASS.

### Task 6: Nối tháng, Excel, lương

**Files:**
- Modify: `h2q-fastcons-app/src/app/api/attendance/month/route.ts`
- Modify: `h2q-fastcons-app/src/app/api/attendance/month/xlsx/route.ts`
- Modify: `h2q-fastcons-app/src/app/api/payroll/route.ts`
- Modify: `h2q-fastcons-app/src/components/manage/MonthClock.tsx`

Tháng: đọc đơn `nhan`; dòng nhân viên có đơn thì `leave` = `leaveNote`, `missing = false`, `leaveClash` khi chấm đủ ca; ngày nghỉ không có lần chấm thì thêm dòng nhân viên trạng thái `Nghỉ`; `staffSummary` thêm `paidLeave`, `unpaidLeave` từ `leaveSplit`. Excel: cột **Nghỉ** ở bảng chi tiết, cột **Nghỉ có lương**, **Nghỉ không lương** ở bảng tổng hợp. Lương: số Phép tự tính cộng `leaveSplit(...).paid`. MonthClock hiện `row.leave`, dấu `Nghỉ mà có chấm`, hai số mới trong cửa sổ người.

- [ ] Test màn: month route có `leaveSplit` và `leaveClash`; xlsx có `Nghỉ có lương`; payroll có `leaveSplit`; MonthClock có `Nghỉ có lương` và `Nghỉ mà có chấm`.
- [ ] FAIL, viết, PASS.

### Task 7: Hướng dẫn và kiểm tra cuối

**Files:**
- Modify: `h2q-fastcons-app/src/components/guide/UserGuide.tsx` (mục xin nghỉ)

- [ ] Test hướng dẫn có `Xin nghỉ`.
- [ ] `npm test`, `npx tsc --noEmit`, `npx eslint` các file mới, `npm run build`.
