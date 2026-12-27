# Vị trí chấm công máy tính Implementation Plan

**Goal:** Máy tính chấm công lấy được vị trí Wi-Fi khi không có GPS, vẫn lưu lần chấm nếu thiếu tọa độ.

**Architecture:** `readClockFix` thử chính xác rồi Wi-Fi trên máy tính. Điện thoại chỉ lấy GPS chính xác. Hook gọi hàm đó lúc chấm. Màn máy tính hiện hướng dẫn bật vị trí.

**Spec:** `docs/superpowers/specs/2026-12-27-desktop-clock-location-design.md`

### Task 1: Fallback vị trí

- Test `readClockFix`: chính xác thành công thì không gọi Wi-Fi; hết giờ thì gọi Wi-Fi; điện thoại hết giờ thì không gọi Wi-Fi; từ chối quyền thì không gọi lại; cả hai thất bại thì null.
- Test màn: punch dùng `captureClock`; có dòng hướng dẫn máy tính.
- Implement helper, hook, MineClock.
- `npm test`, `npx tsc --noEmit`, `npm run build`.
