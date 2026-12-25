# Kiểm soát ca ngắn và bảng chấm công Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ca vào rồi ra ngay hoặc vào muộn không còn đủ công, và danh sách tháng trên máy tính hiện thành bảng gọn.

**Architecture:** Một hàm `shiftCredit` dùng chung cho tự chấm, kỹ sư chấm, tổng kết và lương. UI tháng tách bảng máy tính và thẻ điện thoại.

**Tech Stack:** Next.js, node:test, TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-25-clock-guard-design.md`

## Global Constraints

- Ca sáng kết thúc 11:30. Đủ ca cần tan từ 16:30. Ở lại dưới 30 phút là Vắng.
- Tan trước 16:30 vẫn bắt buộc ghi chú.
- Admin sửa mọi dòng. Người lao động không sửa.
- Không commit trừ khi người dùng yêu cầu.

## Review Focus

- `23:27–23:27` phải là Vắng, không phải Đủ ca.
- `15:00–16:30` phải là Nửa ngày.
- `07:30–07:45` phải là Vắng.
- Cùng ngày hai khách: nửa ca rồi đủ ca, lương lấy đủ ca.
- Ca chính Vắng thì tăng ca không cộng lương.

---

### Task 1: Quy tắc tính công

**Files:**
- Modify: `h2q-fastcons-app/src/lib/construction/staff-clock.ts`
- Test: `h2q-fastcons-app/src/lib/construction/staff-clock.test.ts`
- Modify: `h2q-fastcons-app/src/app/api/attendance/month/route.ts`

**Interfaces:**
- Consumes: giờ `HH:MM`
- Produces: `shiftCredit({ start, end })`, `staffDayFromPunches`, `payDaysFromAttendance`, `staffOvertimeMinutes`

- [ ] **Step 1: Write the failing tests** for instant night punch, late short punch, afternoon-only stay, 15-minute morning stay, inverted times, late forgotten checkout, same-day best credit, and overtime skipped when main shift is Vắng.
- [ ] **Step 2: Run** `npm test` in `h2q-fastcons-app` and confirm the new tests fail.
- [ ] **Step 3: Implement** `MORNING_END = "11:30"`, `MIN_STAY = 30`, `LATE_ABSENT = "17:00"` inside `shiftCredit`. Zero overtime when status is Vắng. Same-day payroll keeps the higher credit. `resyncStaffDay` keeps `dong_y` when there is a start time.
- [ ] **Step 4: Run** `npm test` and confirm pass.

### Task 2: Bảng tháng

**Files:**
- Modify: `h2q-fastcons-app/src/components/manage/MonthClock.tsx`
- Modify: `h2q-fastcons-app/src/components/manage/MineClock.tsx`
- Test: `h2q-fastcons-app/src/lib/construction/screen-copy.test.ts`

- [ ] **Step 1: Write the failing screen-copy test** that MonthClock has a desktop table with Người, Ngày, Khách, Vào, Ra, Công and MineClock month list has Ngày, Vào, Ra, Công.
- [ ] **Step 2: Run** `npm test` and confirm fail.
- [ ] **Step 3: Implement** desktop tables with `hidden lg:block` / `phone-table`, phone cards `lg:hidden`. Show Chấm đúng công for Nửa ngày and for Vắng that still has a start time.
- [ ] **Step 4: Run** `npm test`, `npx tsc --noEmit`.

### Task 3: Kiểm tra

- [ ] Run full `npm test` and `npx tsc --noEmit`.
- [ ] Open `/attendance` if a server is available; unauthenticated redirect is acceptable. Do not invent login.
