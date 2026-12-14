# Kho, thầu phụ, báo cáo và Excel — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Phiếu kho chỉ đổi tồn khi ghi sổ, thanh toán thầu phụ trừ giữ lại, một trang báo cáo đối chiếu, và Excel để trao đổi dự toán với chủ đầu tư.

**Architecture:** Đợt này bắt đầu sau khi plan `2026-12-14-acceptance-payment.md` đã chạy trên Supabase. Tồn bỏ qua phiếu `draft`. Báo cáo đọc số đã có, không tạo sổ kế toán. Excel chỉ gồm năm cột dự toán và các dòng của một hồ sơ thanh toán.

**Tech Stack:** Next.js 16, Supabase, gói `xlsx` cho file Excel, `node --experimental-strip-types --test`.

**Spec:** `docs/superpowers/specs/2026-12-14-construction-process-gap.md` (mục Đợt 2)

## Global Constraints

- Tiền Việt Nam đồng, làm tròn số nguyên bằng `Math.round`.
- Ngôn ngữ nút và tên trang là tiếng Việt, trùng tên menu.
- Không import `@/lib/auth/permissions`. API mới dùng `requireUser`.
- Không làm FaceID, sổ thu chi, hay sổ công văn.
- Tồn chỉ cộng dòng phiếu kho có `status = posted`.

## Review Focus

- Phiếu kho nháp không được làm tồn tăng. Test ở Task 1: tổng tồn bỏ qua `draft`.
- Nhập Excel trùng mã thì sửa dòng cũ, không tạo mã thứ hai. Test ở Task 4.
- Hồ sơ thầu phụ dùng `retention_percent` của hợp đồng giao thầu, không dùng số gõ tay của hồ sơ chủ đầu tư. Test ở Task 2.
- Báo cáo không cộng phiếu thực hiện vào cột đã nghiệm thu. Test ở Task 3.
- File Excel thiếu cột `code` thì từ chối cả file. Test ở Task 4.

---

### Task 1: Phiếu kho nháp và ghi sổ

**Files:**
- Create: `supabase/migrations/20261214140000_stock_draft.sql`
- Modify: `supabase/migrations` không sửa file cũ; hàm mới trong file migration mới, `create or replace function public.post_stock_move`
- Modify: `src/app/api/registers/stock/route.ts`
- Modify: `src/components/manage/StockBoard.tsx`
- Test: `src/lib/construction/stock.test.ts`

**Interfaces:**
- Consumes: `post_stock_move(p_body jsonb)`
- Produces: `onHand(lines: { qty: number; direction: 1 | -1; status: "draft" | "posted" }[]): number`

- [ ] **Step 1: Write the failing test**

`onHand` cộng `qty * direction` chỉ khi `status` là `posted`.

```ts
onHand([
  { qty: 10, direction: 1, status: "posted" },
  { qty: 4, direction: 1, status: "draft" },
  { qty: 3, direction: -1, status: "posted" },
]) === 7
```

- [ ] **Step 2: Run the test and confirm it fails, then implement `onHand`**

Run: `npm test`

- [ ] **Step 3: Draft does not enter the balance**

Migration thêm `stock_moves.status text not null default 'posted' check (status in ('draft', 'posted'))`.

Trong `post_stock_move`, câu tính tồn hiện tại phải bỏ phiếu `draft`. Khi `p_body->>'status' = 'draft'`, vẫn insert phiếu và dòng nhưng không coi các dòng đó là tồn. Khi body không gửi status, giữ `posted` để phiếu đang dùng không đổi hành vi.

API lưu phiếu mới với `status: "draft"`. Nút **Ghi sổ** gọi lại với id phiếu nháp và chuyển nó sang `posted`, lúc đó mới kiểm tra tồn không âm như hàm đang làm với xuất kho.

- [ ] **Step 4: Run tests and commit**

Run: `npm test`
Expected: PASS

```bash
git add supabase/migrations/20261214140000_stock_draft.sql src/lib/construction/stock.test.ts src/app/api/registers/stock/route.ts src/components/manage/StockBoard.tsx
git commit -m "feat: post stock only after the slip is confirmed"
```

### Task 2: Thanh toán thầu phụ

**Files:**
- Create: `supabase/migrations/20261214150000_subcontract_measure.sql`
- Modify: `src/app/api/payments/route.ts`
- Modify: `src/components/manage/PaymentBoard.tsx`
- Test: `src/lib/construction/rules.test.ts`

**Interfaces:**
- Consumes: `certificateTotals`, `work_orders.retention_percent`, `payment_certificates.party`
- Produces: `retentionPercentFor(party: "chu_dau_tu" | "thau_phu", contractPercent: number, typedPercent: number): number`

- [ ] **Step 1: Test the retention source**

`retentionPercentFor("thau_phu", 5, 10) === 5`
`retentionPercentFor("chu_dau_tu", 5, 10) === 10`

Hồ sơ thầu phụ lấy 5 phần trăm trên hợp đồng dù người dùng gõ 10. Hồ sơ chủ đầu tư lấy số được gõ.

- [ ] **Step 2: Link the slip to a work order**

Migration thêm `measurements.work_order_id uuid null references work_orders(id)`.

`POST /api/payments` nhận thêm `party` và `workOrderId`. `party = thau_phu` thì bắt buộc `workOrderId`, phần trăm giữ lại lấy từ hợp đồng, và mỗi phiếu phải có cùng `work_order_id`. Phiếu của hợp đồng khác trả 400 `Phiếu không thuộc hợp đồng thầu phụ này.`

- [ ] **Step 3: Run tests and commit**

```bash
git commit -m "feat: pay subcontractors from their certified quantities"
```

### Task 3: Báo cáo đối chiếu

**Files:**
- Create: `src/lib/construction/report.ts`
- Test: `src/lib/construction/report.test.ts`
- Create: `src/app/api/reports/cost/route.ts`
- Create: `src/components/report/CostReport.tsx`
- Create: `src/app/cost-report/page.tsx`
- Modify: `src/components/layout/AppShell.tsx`

**Interfaces:**
- Consumes: `scheduleMark`
- Produces: `projectCost(input): { planned: number; executed: number; accepted: number; lateTasks: number; confirmedNet: number }`

- [ ] **Step 1: Write the failing test**

Một dòng dự toán khối lượng 10, đơn giá 1000. Phiếu thực hiện đã duyệt số 4. Phiếu nghiệm thu đã chứng nhận số 3. Phiếu thực hiện chưa duyệt số 9 không được tính. Một hạng mục `tre`. Một hồ sơ `confirmed` có `net` 2000 và một hồ sơ `draft` có `net` 500.

Kỳ vọng: `planned` 10000, `executed` 4000, `accepted` 3000, `lateTasks` 1, `confirmedNet` 2000.

- [ ] **Step 2: Implement `projectCost` and the page**

`GET /api/reports/cost` dùng `requireUser`. Title **Báo cáo**. Menu Văn phòng: `{ href: "/cost-report", label: "Báo cáo" }`.

Không đọc bảng `price_moves`. Không sửa `src/app/api/reports/summary/route.ts`.

- [ ] **Step 3: Run tests and commit**

```bash
git commit -m "feat: compare planned, executed, and accepted amounts"
```

### Task 4: Excel dự toán và hồ sơ thanh toán

**Files:**
- Create: `src/lib/construction/boq-sheet.ts`
- Test: `src/lib/construction/boq-sheet.test.ts`
- Create: `src/app/api/registers/boq/sheet/route.ts`
- Create: `src/app/api/payments/[id]/sheet/route.ts`
- Modify: `package.json` (dependency `xlsx`)

**Interfaces:**
- Consumes: dòng `boq_items` của một công trình
- Produces: `applyBoqRows(existing: { code: string }[], incoming: { code: string; description: string; unit: string; plannedQty: number; rate: number }[]): { updates: ...; inserts: ... }`

- [ ] **Step 1: Write the failing test**

Đã có mã `HM-01`. File đưa `HM-01` với khối lượng 8 và mã mới `HM-02`. Kết quả: một update `HM-01`, một insert `HM-02`.

File không có cột `code` thì `applyBoqRows` không được gọi; hàm `requireBoqColumns(headers: string[])` ném `Error("File thiếu cột code.")` khi thiếu `code`, `description`, `unit`, `planned_qty`, hoặc `rate`.

- [ ] **Step 2: Import and export**

Cài `xlsx`. Xuất và nhập đúng năm cột đó. Xuất hồ sơ thanh toán gồm mã hồ sơ, mô tả, khối lượng, đơn giá, thành tiền, gross, retention, net.

Nút trên trang dự toán: **Xuất Excel**, **Nhập Excel**. Nút trên hồ sơ thanh toán: **Xuất Excel**.

- [ ] **Step 3: Run tests and commit**

```bash
git commit -m "feat: exchange the BOQ and payment certificate as Excel"
```

### Task 5: Số người có mặt hôm nay

**Files:**
- Modify: `src/app/api/registers/control/route.ts`
- Modify: `src/components/manage/ControlBoard.tsx`

**Interfaces:**
- Consumes: `attendance.status`, `attendance.work_date`
- Produces: trường `presentToday` trong JSON điều hành

- [ ] **Step 1: Count and show**

Đếm dòng `status = 'Có mặt'` có `work_date` là ngày `Asia/Ho_Chi_Minh`, theo `project_id` đang xem. Hiện câu `Hôm nay có mặt: N người` trên trang Điều hành.

- [ ] **Step 2: Commit**

```bash
git commit -m "feat: show today's headcount from the attendance roll"
```
