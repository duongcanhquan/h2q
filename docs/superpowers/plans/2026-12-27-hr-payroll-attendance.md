# Chấm công, nhân sự, lương và phân quyền Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chấm công, duyệt làm thêm, hồ sơ 3P, cài đặt lương, cửa sổ làm lương và superadmin chạy đúng spec, màn hình gọn theo tab.

**Architecture:** Logic thuần nằm trong `src/lib/construction`. API đọc/ghi Supabase. Màn hình dùng tab sẵn có, bảng máy tính, thẻ điện thoại. SQL mới dán trên Supabase; chưa chạy thì báo đúng file.

**Tech Stack:** Next.js 16, node:test, TypeScript, Supabase, xlsx.

**Spec:** `docs/superpowers/specs/2026-12-27-hr-payroll-attendance-design.md`

## Global Constraints

- Ngày công chuẩn mặc định 26, chọn được 25 hoặc 26. Giờ một ngày mặc định 8.
- Văn phòng: sáng thứ 7 nửa công. Kỹ thuật: thứ 7 đủ ngày như ngày thường.
- Chỉ giờ làm thêm đã chấp nhận mới vào lương. Bỏ nút Tăng ca.
- Superadmin toàn quyền. Admin chỉ ô được tick. Admin hiện tại chuyển thành superadmin.
- Công nhân hiện trường giữ công thức tháng/ngày cũ đến khi gắn Thời vụ.
- Phiếu PDF không làm vòng này.
- Không commit trừ khi người dùng yêu cầu.
- Không chạy SQL khóa quyền cho đến khi `/api/files` đã lên.
- Màn hình: tab thay vì kéo dài; máy tính dùng hết chiều ngang; nhóm ô quyền theo khu; nút tối thiểu 44px.

## Review Focus

- Người chưa chọn khối: tổng kết nhắc, không chốt tháng người đó.
- Xin làm thêm khi tháng đã chốt: bị từ chối.
- Chấp nhận sửa ngày khi admin đã sửa tay: không đè trừ khi xác nhận.
- Hồ sơ thiếu P1 của người chính thức: dòng báo thiếu, không vào tổng chi.
- Đổi ngày công chuẩn 25 và 26: đơn giá giờ đổi theo.

---

### Task 1: Superadmin và ô quyền

**Files:**
- Modify: `h2q-fastcons-app/src/lib/construction/duties.ts`
- Modify: `h2q-fastcons-app/src/lib/construction/duties.test.ts`
- Modify: `h2q-fastcons-app/src/lib/data/people.ts`
- Modify: `h2q-fastcons-app/src/lib/construction/user-admin.ts`
- Modify: `h2q-fastcons-app/src/lib/construction/rules.ts`
- Modify: `h2q-fastcons-app/src/lib/construction/papers.ts`
- Create: `h2q-fastcons-app/supabase/migrations/20261227120000_hr_payroll.sql`
- Create: `h2q-fastcons-app/supabase/migrations/20261227121000_run_hr_payroll.sql`

**Interfaces:**
- Produces: `fullAccess(role)`, `DUTY_IDS` thêm `cai_dat_luong`, `duyet_cong`, `tinh_luong`, `chot_luong`. `DUTY_GROUPS` chia Hệ thống không nằm trong duties; Hiện trường, Nhân sự, Lương, Kế toán.

- [ ] **Step 1:** Viết test: superadmin có mọi ô; admin không tự có mọi ô; admin có `tinh_luong` mở `/people?tab=luong`; engineer không mở `/pay-setup`.
- [ ] **Step 2:** Chạy `npm test` trong `h2q-fastcons-app`, xác nhận test mới đỏ.
- [ ] **Step 3:** Sửa `fullAccess`, `allowsDuty`, `canOpenPath`, `accessDuties`. `is_admin()` SQL gồm `superadmin`. `has_duty` chỉ superadmin hoặc ô được tick. Migrate `app_role = 'admin'` thành `superadmin`.
- [ ] **Step 4:** Chạy lại test quyền.

### Task 2: Màn phân quyền theo khu

**Files:**
- Modify: `h2q-fastcons-app/src/components/admin/UserAdmin.tsx`
- Modify: `h2q-fastcons-app/src/app/api/admin/users/route.ts`
- Modify: `h2q-fastcons-app/src/app/api/admin/users/[id]/route.ts`
- Test: `h2q-fastcons-app/src/lib/construction/screen-copy.test.ts`

- [ ] **Step 1:** Test màn UserAdmin có tiêu đề Hệ thống, Hiện trường, Nhân sự, Lương, Kế toán và dòng việc dưới từng ô.
- [ ] **Step 2:** Chạy test, xác nhận đỏ.
- [ ] **Step 3:** Vẽ tick theo khu. Ô Superadmin chỉ superadmin tick. Không tự tick cho mình.
- [ ] **Step 4:** Test xanh.

### Task 3: Công thức ca, thứ 7, tổng hợp người

**Files:**
- Modify: `h2q-fastcons-app/src/lib/construction/staff-clock.ts`
- Modify: `h2q-fastcons-app/src/lib/construction/staff-clock.test.ts`
- Create: `h2q-fastcons-app/src/lib/construction/month-staff.ts`
- Create: `h2q-fastcons-app/src/lib/construction/month-staff.test.ts`

**Interfaces:**
- Produces: `shiftCredit({ start, end, weekday, khoi, marks })`, `staffMonthRows(...)`, `nightMinutes(from, to)`.

- [ ] **Step 1:** Test văn phòng thứ 7 vào 07:30 tan 11:30 = nửa công; kỹ thuật cùng giờ tan 16:30 = đủ công; OT chưa duyệt không cộng.
- [ ] **Step 2:** Chạy test, xác nhận đỏ.
- [ ] **Step 3:** Cài `shiftCredit` theo khối. `nextPunch` chỉ còn vào/tan.
- [ ] **Step 4:** Test xanh.

### Task 4: Công thức lương 3P

**Files:**
- Create: `h2q-fastcons-app/src/lib/construction/pay-setup.ts`
- Create: `h2q-fastcons-app/src/lib/construction/pay-engine.ts`
- Create: `h2q-fastcons-app/src/lib/construction/pay-engine.test.ts`
- Modify: `h2q-fastcons-app/src/lib/construction/payroll.ts` giữ công thức công nhân cũ.

**Interfaces:**
- Produces: `defaultPaySetup()`, `staffPay(profile, monthInput, setup)`, `legacyWorkerPay` gọi `payrollFor`.

- [ ] **Step 1:** Test người mẫu P1 6.5tr BHXH 682500 / 1397500; OT 2 CN + 10h với chuẩn 25 khớp 1.527.500 chế độ luật nền P1; chuẩn 26 đổi đơn giá; thử việc; thời vụ; công nhân cũ.
- [ ] **Step 2:** Chạy test, xác nhận đỏ.
- [ ] **Step 3:** Cài công thức spec.
- [ ] **Step 4:** Test xanh.

### Task 5: API hồ sơ, cài đặt, yêu cầu, tháng, lương

**Files:**
- Modify: `h2q-fastcons-app/src/app/api/payroll/route.ts`
- Create: `h2q-fastcons-app/src/app/api/pay-setup/route.ts`
- Create: `h2q-fastcons-app/src/app/api/attendance/claims/route.ts`
- Modify: `h2q-fastcons-app/src/app/api/attendance/mine/route.ts`
- Modify: `h2q-fastcons-app/src/app/api/attendance/month/route.ts`
- Create: `h2q-fastcons-app/src/app/api/attendance/month/xlsx/route.ts`
- Modify: `h2q-fastcons-app/src/lib/supabase/database.types.ts`

- [ ] SQL đủ bảng `pay_setup`, `pay_holidays`, `staff_claims`, `comp_rest`, cột hồ sơ 3P, `pay_runs`.
- [ ] Chốt tháng từ chối khi còn yêu cầu chờ hoặc người thiếu khối.
- [ ] Không tính lương khi tháng chưa chốt.

### Task 6: Màn hình tab, bảng, không kéo dài

**Files:**
- Modify: MineClock, ClockDesk, MonthClock, PeopleBoard, UserAdmin, UserGuide, AppShell
- Create: `PaySetupBoard.tsx`, `app/pay-setup/page.tsx`
- Test: screen-copy cho tab Việc/Hợp đồng/Lương/Giấy tờ, Cài đặt Ca/Công/Làm thêm/BHXH/Thuế/Lễ, Lương bước 1-6.

- [ ] Máy tính: bảng full chiều ngang, tab, không cột trống.
- [ ] Điện thoại: nút lớn như màn chấm hiện tại.
- [ ] Bỏ Tăng ca trên MineClock. Thêm Xin làm thêm, Xin sửa ngày.

### Task 7: Kiểm

- [ ] `npm test`, `npx tsc --noEmit`, lint file đã sửa, `npx next build`.
- [ ] Mở `/attendance`, `/people`, `/users`, `/pay-setup` nếu vào được; chuyển login thì không bịa mật khẩu.
