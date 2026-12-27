# Vào app mở chấm công Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Vào app mở Chấm công; GPS chính xác hỏi một lần rồi lấy im lặng.

**Architecture:** Đổi các cửa vào sang `/attendance`. Tách luật nhớ quyền GPS ra `clock-geo.ts`. Màn chấm chỉ gọi GPS lúc mở khi đã được phép.

**Tech Stack:** Next.js PWA, Geolocation API, Permissions API, node:test.

**Spec:** `docs/superpowers/specs/2026-12-27-clock-entry-gps-design.md`

## Global Constraints

- Đăng nhập, trang chủ, app đã cài, **Vào hệ thống** vào `/attendance`.
- `next` cụ thể vẫn được giữ sau đăng nhập.
- Mở màn chấm không hỏi GPS khi chưa được phép.
- Chấm vẫn `enableHighAccuracy: true`.

## Review Focus

- Safari không hỏi được Permissions API: dựa vào nhớ trên máy, không gọi GPS lúc mở nếu chưa nhớ.
- Quyền bị thu hồi: xóa nhớ, lần chấm sau hỏi lại.
- App đã cài vẫn giữ `start_url` cũ cho đến khi cài lại hoặc trình duyệt làm mới manifest.

### Task 1: Cửa vào Chấm công

**Files:**
- Modify: `h2q-fastcons-app/public/manifest.webmanifest`
- Modify: `h2q-fastcons-app/src/components/rules/RulesBoard.tsx`
- Test: `h2q-fastcons-app/src/lib/construction/screen-copy.test.ts`

- [ ] Test: manifest `start_url` là `/attendance`; nút Vào hệ thống trỏ `/attendance`; login, trang chủ, proxy vẫn `/attendance`.
- [ ] Đổi hai file cửa vào.
- [ ] `npm test` xanh cho các assert đó.

### Task 2: Nhớ quyền GPS

**Files:**
- Create: `h2q-fastcons-app/src/lib/geo/clock-geo.ts`
- Create: `h2q-fastcons-app/src/lib/geo/clock-geo.test.ts`
- Modify: `h2q-fastcons-app/package.json`
- Modify: `h2q-fastcons-app/src/hooks/useGeolocation.ts`
- Modify: `h2q-fastcons-app/src/components/manage/MineClock.tsx`
- Test: `h2q-fastcons-app/src/lib/construction/screen-copy.test.ts`

**Interfaces:**
- Produces: `geoAlreadyAllowed(nav, store): Promise<boolean>`, `rememberGeoOk(store)`, `forgetGeoOk(store)`, `geoDenied(code): boolean`

- [ ] Test helper: granted → true; denied → false; Safari lỗi query + đã nhớ → true; chưa nhớ → false; mã 1 là từ chối.
- [ ] Test màn: boot dùng `geoAlreadyAllowed`; không còn `void capture(true)` ngay lúc mở.
- [ ] Implement helper, hook nhớ/xóa, MineClock chỉ capture lúc mở khi đã được phép.
- [ ] `npm test`, `npx tsc --noEmit`, `npm run build`.
