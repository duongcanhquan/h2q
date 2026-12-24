# Nửa ca và sửa công Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quên tan ca hoặc về sớm trước 16:30 thì tính nửa ca; admin sửa và bù công; người lao động xem tháng của mình.

**Architecture:** Quy tắc nằm trong `staff-clock.ts`. Lần chấm lưu ghi chú. Dòng `attendance` lưu trạng thái `Nửa ngày` / `Có mặt` / `Vắng` và cờ admin đã sửa. Màn Của tôi và Tổng kết tháng đọc cùng quy tắc.

**Tech Stack:** Next.js, Supabase, node:test.

**Spec:** `docs/superpowers/specs/2026-12-24-clock-credit-design.md`

## Global Constraints

- Ca sáng hết 11:30. Nửa ca khi tan trước 16:30 hoặc chưa tan ca.
- Ghi chú bắt buộc khi tan trước 16:30.
- Người lao động không sửa tháng của mình.
- Chỉ admin sửa và chấm đúng công.
- Tháng đã chốt thì khóa.

## Review Focus

- Tan ca đúng 16:30 là đủ ca.
- Tan ca 16:29 là nửa ca và thiếu ghi chú thì không lưu.
- Vào 07:30 không tan ca là nửa ca, không phải đủ ngày.
- Admin đã sửa thì lần chấm sau không đè trạng thái admin.
- Người thường gọi API sửa tháng bị từ chối.

---

### Task 1: Quy tắc nửa ca

**Files:**
- Modify: `h2q-fastcons-app/src/lib/construction/staff-clock.ts`
- Test: `h2q-fastcons-app/src/lib/construction/staff-clock.test.ts`

**Interfaces:**
- Produces: `shiftCredit({ start, end })`, `noteRequired(end)`, `noteOffered(end)`, `staffDayFromPunches` thêm `status`

- [ ] Test đỏ rồi code: 07:30–không tan = Nửa ngày; 07:30–16:29 = Nửa ngày; 07:30–16:30 = Có mặt; ghi chú bắt buộc trước 16:30.

### Task 2: SQL ghi chú và cờ admin sửa

**Files:**
- Create: `supabase/migrations/20261224120000_clock_credit.sql`
- Create: `supabase/migrations/20261224121000_run_clock_credit.sql`
- Modify: `src/lib/construction/gate-sql.test.ts`
- Modify: `src/lib/supabase/database.types.ts`

### Task 3: API chấm, tháng của tôi, admin sửa

**Files:**
- Modify: `src/app/api/attendance/mine/route.ts`
- Modify: `src/app/api/attendance/month/route.ts`
- Modify: `src/app/api/attendance/route.ts`

### Task 4: Màn hình

**Files:**
- Modify: `src/components/manage/MineClock.tsx`
- Modify: `src/components/manage/MonthClock.tsx`
- Modify: `src/components/manage/TimeBoard.tsx`
- Modify: `src/lib/construction/screen-copy.test.ts`
