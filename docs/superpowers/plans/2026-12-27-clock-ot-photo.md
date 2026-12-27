# Làm thêm trên màn chấm và ảnh ngày cũ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Màn Chấm gửi làm thêm hôm nay tại chỗ; ngày cũ có ảnh minh chứng cho người duyệt.

**Architecture:** Helper `claimDay` quyết định ngày cũ và ảnh. API claims lưu `photo_1`/`photo_2`. Upload ảnh yêu cầu dùng phiên đăng nhập, không đòi quyền thi công. MineClock mở form hôm nay; cửa sổ tháng và bảng duyệt hiện ảnh.

**Tech Stack:** Next.js, Supabase, node:test.

**Spec:** `docs/superpowers/specs/2026-12-27-clock-ot-photo-design.md`

## Global Constraints

- Copy: **Đăng ký làm thêm hôm nay**, **Ảnh minh chứng**, **Chờ duyệt**.
- Ảnh tối đa 2, không bắt buộc, chỉ ngày trước hôm nay theo giờ Việt Nam.
- Làm thêm hôm nay trên màn Chấm không hỏi ảnh.
- Người tự chấm gửi được ảnh.
- Không commit trừ khi người dùng yêu cầu.

## Review Focus

- Chưa chạy SQL ảnh: gửi yêu cầu không ảnh vẫn lưu; gửi kèm ảnh thì báo dán file SQL.
- Tháng đã chốt: không hiện form làm thêm hôm nay.
- Chưa chọn địa điểm: nút làm thêm không gửi, nhắc chọn địa điểm.
- Ảnh thứ 3 bị bỏ, chỉ giữ 2 ảnh đầu.
- Người duyệt không có ảnh thì dòng yêu cầu vẫn duyệt được như cũ.

---

### Task 1: Luật ngày và SQL ảnh

**Files:**
- Create: `h2q-fastcons-app/src/lib/construction/claim-photo.ts`
- Create: `h2q-fastcons-app/src/lib/construction/claim-photo.test.ts`
- Create: `h2q-fastcons-app/supabase/migrations/20261227200000_claim_photo.sql`
- Create: `h2q-fastcons-app/supabase/migrations/20261227201000_run_claim_photo.sql`
- Modify: `h2q-fastcons-app/src/lib/construction/gate-sql.test.ts`

**Interfaces:**
- Produces: `pastClaimDay(workDate: string, today: string): boolean`, `claimPhotoUrls(input: unknown): string[]`, `todayOtPending(claims, today): boolean`

- [ ] Test `pastClaimDay("2026-12-26", "2026-12-27")` true; cùng ngày false.
- [ ] Test `claimPhotoUrls` giữ tối đa 2 URL không rỗng.
- [ ] Test SQL thêm `photo_1` và `photo_2` trên `staff_claims`.
- [ ] Implement helper và hai file SQL. File chạy dán được một lần.

### Task 2: API yêu cầu và tải ảnh

**Files:**
- Modify: `h2q-fastcons-app/src/app/api/attendance/claims/route.ts`
- Modify: `h2q-fastcons-app/src/app/api/attendance/month/route.ts`
- Create: `h2q-fastcons-app/src/app/api/attendance/claim-photo/route.ts`
- Modify: `h2q-fastcons-app/src/lib/storage/files.ts`
- Modify: `h2q-fastcons-app/src/lib/supabase/database.types.ts`
- Modify: `h2q-fastcons-app/src/lib/construction/screen-copy.test.ts`

**Interfaces:**
- Consumes: `claimPhotoUrls`
- Produces: GET claims trả `photo_1`, `photo_2`. POST nhận `photo_1`, `photo_2`. POST `/api/attendance/claim-photo` trả `{ file_url }`.

- [ ] Test screen-copy: claims GET/POST đọc `photo_1`; claim-photo dùng `requireUser`; thiếu cột thì báo file `20261227201000_run_claim_photo.sql`.
- [ ] GET/POST claims lưu và trả ảnh. Thiếu cột mà không gửi ảnh thì lưu như cũ. Thiếu cột mà có ảnh thì báo SQL.
- [ ] Upload chỉ nhận ảnh, tối đa 15 MB, thư mục `cham-cong`.

### Task 3: Màn chấm, tháng, duyệt, hướng dẫn

**Files:**
- Modify: `h2q-fastcons-app/src/components/manage/MineClock.tsx`
- Modify: `h2q-fastcons-app/src/components/manage/PeopleBoard.tsx`
- Modify: `h2q-fastcons-app/src/components/manage/MonthClock.tsx`
- Modify: `h2q-fastcons-app/src/components/guide/UserGuide.tsx`
- Modify: `h2q-fastcons-app/src/lib/construction/screen-copy.test.ts`

**Interfaces:**
- Consumes: `pastClaimDay`, `todayOtPending`, `/api/attendance/claim-photo`

- [ ] Test màn Chấm có **Đăng ký làm thêm hôm nay**; cửa sổ ngày cũ có **Ảnh minh chứng**; bảng duyệt có ảnh.
- [ ] Form hôm nay gửi `lam_them` với ngày hôm nay, không gửi ảnh.
- [ ] Ngày cũ chọn tối đa 2 ảnh rồi gửi kèm yêu cầu.
- [ ] Hướng dẫn: làm thêm hôm nay ngay màn Chấm; ngày cũ thêm ảnh nếu có.

### Task 4: Kiểm tra

- [ ] `npm test`, `npx tsc --noEmit`, `npm run build` trong `h2q-fastcons-app`.
- [ ] Mở `/attendance` trên máy local. Nếu bị chuyển đăng nhập thì ghi lại, không dùng mật khẩu quan sát được.
