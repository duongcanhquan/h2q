# Sổ nhà cung cấp và chấm công điện thoại

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trên điện thoại, quản lý tìm nhà cung cấp theo khách và hạng mục, lưu giá, ghi chú, ảnh nhỏ; cán bộ chấm công chọn nhà máy bằng nút rõ.

**Architecture:** Luật tìm, khớp khu vực, xếp giá nằm trong `supplier-catalog.ts`. Dữ liệu mới: hạng mục, gắn nhà với khách, dòng hàng, lần khảo. Trang `/supply` thành sổ điện thoại. `/attendance` tab Của tôi chọn nhà máy bằng nút.

**Tech Stack:** Next.js 16, Supabase, `node --experimental-strip-types --test`

**Spec:** `docs/superpowers/specs/2026-12-24-supplier-catalog-design.md`

## Global Constraints

- Chỉ admin hoặc ô quản lý mở và ghi sổ nhà cung cấp.
- Chỉ admin hoặc ô báo giá thấy số tiền.
- Ảnh khảo giá cạnh dài tối đa 960px, JPEG, tối đa 2 tấm, không bắt buộc, không nhận video.
- Giá và ghi chú bắt buộc khi lưu lần khảo.
- Giá, ghi chú, ảnh gắn dòng hàng của nhà, không gắn chung hạng mục.
- Khớp khu vực bằng chữ địa chỉ, không đo GPS.
- Định mức cũ vẫn dùng `material_prices`.
- Không commit trừ khi người dùng yêu cầu.

## Review Focus

- Gõ `sat thep` vẫn ra hạng mục Sắt thép.
- Một nhà tick hai khách thì hiện ở cả hai.
- Người không có ô báo giá thấy món, không thấy số tiền.
- Máy bán và máy thuê không trộn khi xếp giá.
- Cán bộ chưa giao nhà máy: màn Của tôi nói rõ, không để ô chọn trống khó thấy.

---

### Task 1: Luật tìm và xếp nhà cung cấp

**Files:**
- Create: `h2q-fastcons-app/src/lib/construction/supplier-catalog.ts`
- Test: `h2q-fastcons-app/src/lib/construction/supplier-catalog.test.ts`

**Interfaces:**
- Produces: `foldSearch`, `areaMatch`, `rankOffers`, `SEED_GROUPS`, `QUOTE_PHOTO_EDGE`

- [ ] Test fold, area, rank, sale/rent split, hide price
- [ ] Implement helpers
- [ ] `node --experimental-strip-types --test src/lib/construction/supplier-catalog.test.ts`

### Task 2: Chấm công chọn nhà máy bằng nút

**Files:**
- Modify: `MineClock.tsx`, `ClockDesk.tsx`, `TimeBoard.tsx`, `api/attendance/mine/route.ts`, `screen-copy.test.ts`

- [ ] Test màn Của tôi có nút nhà máy, không chỉ thẻ select
- [ ] GET mine trả thêm địa chỉ và khách
- [ ] Nút nhà máy, tìm nhà máy, nút chấm lớn

### Task 3: SQL sổ khảo giá

**Files:**
- Create: `supabase/migrations/20261224110000_supplier_catalog.sql`
- Create: `supabase/migrations/20261224111000_run_supplier_catalog.sql`
- Modify: `gate-sql.test.ts`

- [ ] Tạo bảng trước quyền, seed hạng mục, file dán được

### Task 4: API sổ nhà cung cấp

**Files:**
- Create: `src/app/api/registers/catalog/route.ts`
- Modify: `files.ts` folder `khao-gia`, `photos` route maxEdge 960, `database.types.ts`

- [ ] GET catalog theo khách, hạng mục, chữ tìm
- [ ] POST nhà, hạng mục, dòng hàng, lần khảo
- [ ] Ảnh lưu thư mục khao-gia, nén 960

### Task 5: Màn điện thoại Nhà cung cấp

**Files:**
- Create: `src/components/manage/CatalogDesk.tsx`
- Modify: `src/app/supply/page.tsx`, `SupplyBoard.tsx` giữ định mức ở tab phụ, `UserGuide.tsx`

- [ ] Chọn khách, nhóm, hạng mục, thẻ kết quả, gọi, bản đồ, sao chép
- [ ] Form thêm nhà và khảo giá, nhãn rõ, nút lớn

### Task 6: Kiểm tra

- [ ] `npm test` và `npx tsc --noEmit` trong `h2q-fastcons-app`
- [ ] Mở `/attendance` và `/supply` nếu đăng nhập được
