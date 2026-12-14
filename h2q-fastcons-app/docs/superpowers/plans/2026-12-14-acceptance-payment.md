# Khép nghiệm thu và thanh toán — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm tiến độ hạng mục, biên bản nghiệm thu trong 24 giờ, và hồ sơ thanh toán chỉ từ khối lượng đã nghiệm thu cùng phát sinh đã duyệt.

**Architecture:** Luật ngày, cửa sổ 24 giờ và tiền nằm trong `src/lib/construction/rules.ts`, có test `node:test` trước khi đụng database. API ghi biên bản sau khi `decide_measurement` trả quyết định cuối của phiếu nghiệm thu. Hồ sơ thanh toán chỉ nhận dòng mà `canBillSlip` và `canBillChange` cho phép.

**Tech Stack:** Next.js 16 App Router, Supabase Postgres, TypeScript, `node --experimental-strip-types --test`.

**Spec:** `docs/superpowers/specs/2026-12-14-construction-process-gap.md`

## Global Constraints

- Tiền Việt Nam đồng, làm tròn số nguyên bằng `Math.round`.
- Ngày tiến độ là lịch `YYYY-MM-DD`, so sánh theo ngày, không theo giờ.
- Cửa sổ 24 giờ nghiệm thu tính bằng mili giây: `quyết định - lúc tạo phiếu <= 24 * 60 * 60 * 1000` thì còn trong hạn. Đúng 24 giờ vẫn trong hạn. Lớn hơn 24 giờ là trễ hạn.
- Đồng hồ chạy từ `measurements.created_at` đến `measurements.approved_at`. Phiếu được gửi lúc tạo.
- Người ký lấy `profiles.full_name`, nếu trống thì lấy email.
- Ngôn ngữ nút và tên trang là tiếng Việt, trùng tên menu.
- Không import `@/lib/auth/permissions`. API mới dùng `requireUser` trong `src/lib/data/field.ts`.
- Không bắt đầu đợt 2 (kho nháp, Excel, báo cáo) trong plan này.

## Review Focus

- Phiếu thực hiện đã duyệt không được vào hồ sơ thanh toán. Test `canBillSlip` từ chối `entryKind: "thuc_hien"` trong Task 1, và API thanh toán gọi hàm đó trong Task 5.
- Phát sinh chưa `Approved` không được vào hồ sơ. Test `canBillChange("Draft")`, `Submitted`, `Rejected` trong Task 1.
- Cùng một phiếu nghiệm thu không nằm trên hai hồ sơ. Test `canBillSlip` khi `alreadyBilled: true` trong Task 1; Task 5 truy vấn dòng đã có trước khi insert.
- Duyệt cấp giữa chưa phải quyết định cuối, không tạo biên bản. Task 4 chỉ insert khi `certified` hoặc `approval_status` là `Rejected`, và không insert khi `awaiting_next_level` có giá trị.
- Hạng mục không có ngày kết thúc không được gọi là trễ. Test `scheduleMark` với `plannedEnd: null` trong Task 1.
- Tổng âm không bị trừ giữ lại. Test `certificateTotals([-100], 5)` trong Task 1.

---

### Task 1: Luật tiến độ, 24 giờ và tiền

**Files:**
- Create: `src/lib/construction/rules.ts`
- Test: `src/lib/construction/rules.test.ts`
- Modify: `package.json` (thêm script `test`)

**Interfaces:**
- Consumes: không
- Produces:
  - `scheduleMark(task: { plannedEnd: string | null; actualEnd: string | null }, today: string): { mark: "chua_len_kh" | "dung_han" | "tre" | "xong"; lateDays: number }`
  - `withinAcceptanceWindow(requestedAt: Date, decidedAt: Date): boolean`
  - `certificateTotals(amounts: number[], retentionPercent: number): { gross: number; retentionAmount: number; net: number }`
  - `canBillSlip(slip: { entryKind: "thuc_hien" | "nghiem_thu"; certified: boolean; alreadyBilled: boolean }): boolean`
  - `canBillChange(status: string, alreadyBilled: boolean): boolean`

- [ ] **Step 1: Write the failing test**

`src/lib/construction/rules.test.ts` import các hàm từ `./rules.ts` và assert đúng các giá trị sau:

```ts
scheduleMark({ plannedEnd: null, actualEnd: null }, "2026-12-14")
// { mark: "chua_len_kh", lateDays: 0 }

scheduleMark({ plannedEnd: "2026-12-14", actualEnd: null }, "2026-12-14")
// { mark: "dung_han", lateDays: 0 }

scheduleMark({ plannedEnd: "2026-12-01", actualEnd: null }, "2026-12-14")
// { mark: "tre", lateDays: 13 }

scheduleMark({ plannedEnd: "2026-12-01", actualEnd: "2026-12-20" }, "2026-12-14")
// { mark: "xong", lateDays: 19 }

withinAcceptanceWindow(new Date("2026-12-14T00:00:00.000Z"), new Date("2026-12-15T00:00:00.000Z")) === true
withinAcceptanceWindow(new Date("2026-12-14T00:00:00.000Z"), new Date("2026-12-15T00:00:00.001Z")) === false

certificateTotals([1000, 500], 5) // { gross: 1500, retentionAmount: 75, net: 1425 }
certificateTotals([1001], 10) // { gross: 1001, retentionAmount: 100, net: 901 }
certificateTotals([0], 5) // { gross: 0, retentionAmount: 0, net: 0 }
certificateTotals([-100], 5) // { gross: -100, retentionAmount: 0, net: -100 }
certificateTotals([1000], 101) // throw Error "Tỷ lệ giữ lại từ 0 đến 100."

canBillSlip({ entryKind: "nghiem_thu", certified: true, alreadyBilled: false }) === true
canBillSlip({ entryKind: "thuc_hien", certified: true, alreadyBilled: false }) === false
canBillSlip({ entryKind: "nghiem_thu", certified: true, alreadyBilled: true }) === false
canBillSlip({ entryKind: "nghiem_thu", certified: false, alreadyBilled: false }) === false
canBillChange("Approved", false) === true
canBillChange("Draft", false) === false
canBillChange("Submitted", false) === false
canBillChange("Rejected", false) === false
canBillChange("Approved", true) === false
```

Số ngày là hiệu hai ngày lịch UTC, không phụ thuộc múi giờ máy.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --test src/lib/construction/rules.test.ts`
Expected: FAIL vì module `rules.ts` chưa có.

- [ ] **Step 3: Implement the five functions in `src/lib/construction/rules.ts`**

`scheduleMark` xét `actualEnd` trước `plannedEnd`. `today` bằng `plannedEnd` là `dung_han`. `certificateTotals` ném `Error("Tỷ lệ giữ lại từ 0 đến 100.")` khi phần trăm ngoài 0..100. `canBillSlip` chỉ đúng khi đủ cả ba điều kiện nghiệm thu, đã chứng nhận, chưa lên hồ sơ.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --experimental-strip-types --test src/lib/construction/rules.test.ts`
Expected: PASS

Thêm `"test": "node --experimental-strip-types --test src/lib/construction/*.test.ts"` vào `package.json`.

- [ ] **Step 5: Commit**

```bash
git add src/lib/construction/rules.ts src/lib/construction/rules.test.ts package.json
git commit -m "feat: add construction schedule, acceptance, and payment rules"
```

### Task 2: Bảng tiến độ, biên bản và hồ sơ thanh toán

**Files:**
- Create: `supabase/migrations/20261214120000_process_gap.sql`

**Interfaces:**
- Consumes: `public.tasks`, `public.measurements`, `public.scope_changes`, `public.projects`, `public.is_project_member`, `public.is_admin`
- Produces: cột ngày trên `tasks`; bảng `acceptance_acts`; bảng `payment_certificates` và `payment_lines`; sequence `payment_cert_seq`

- [ ] **Step 1: Write the migration**

Thêm bốn cột `date` nullable trên `tasks`: `planned_start`, `planned_end`, `actual_start`, `actual_end`.

Thêm hai cột `text` nullable trên `diaries`: `incident_note`, `remedy_note`.

`acceptance_acts`: `measurement_id uuid unique not null references measurements(id)`, `project_id`, `requested_at`, `decided_at`, `result text check (result in ('chap_nhan', 'khong_chap_nhan'))`, `conclusion`, `repair_request`, `next_work_allowed boolean`, `signer_contractor`, `signer_supervisor`, `signer_subcontractor`, `place_text`, `within_24h boolean`.

`payment_certificates`: `code text unique`, `project_id`, `period_from date`, `period_to date`, `status text check (status in ('draft', 'submitted', 'confirmed')) default 'draft'`, `party text not null default 'chu_dau_tu' check (party in ('chu_dau_tu', 'thau_phu'))`, `work_order_id uuid null references work_orders(id)`, `retention_percent numeric not null default 0`, `gross`, `retention_amount`, `net` numeric not null default 0.

`payment_lines`: `certificate_id` on delete cascade, `measurement_id` null references measurements, `scope_change_id` null references scope_changes, `source text check (source in ('nghiem_thu', 'phat_sinh'))`, `description`, `qty`, `rate`, `amount`. Unique từng phần trên `measurement_id` và trên `scope_change_id` khi không null.

Sequence `payment_cert_seq`. RLS: thành viên công trình được đọc; chỉ admin được ghi. Dùng policy cùng kiểu `boq_headers` trong `supabase/migrations/20261103233000_buildsuite_registers.sql`.

- [ ] **Step 2: Check the file names the tables**

Run: `Select-String -Path supabase/migrations/20261214120000_process_gap.sql -Pattern "acceptance_acts|payment_certificates|payment_lines|incident_note|planned_end"`
Expected: mỗi tên xuất hiện ít nhất một lần.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20261214120000_process_gap.sql
git commit -m "feat: add schedule, acceptance act, and payment certificate tables"
```

Chạy file SQL này trên Supabase trước khi mở các trang mới. Chưa chạy thì API sẽ lỗi thiếu bảng.

### Task 3: Trang Tiến độ

**Files:**
- Create: `src/app/api/projects/[id]/schedule/route.ts`
- Create: `src/components/manage/ScheduleBoard.tsx`
- Create: `src/app/schedule/page.tsx`
- Modify: `src/components/layout/AppShell.tsx` (thêm mục menu)

**Interfaces:**
- Consumes: `scheduleMark` từ `src/lib/construction/rules.ts`; `requireUser`
- Produces: `GET` và `PATCH /api/projects/[id]/schedule`

- [ ] **Step 1: Implement the route**

`GET` trả `{ tasks: { id, code, subject, plannedStart, plannedEnd, actualStart, actualEnd, mark, lateDays }[] }` của công trình. `today` là ngày lịch `Asia/Ho_Chi_Minh` bằng `toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })`, rồi đưa vào `scheduleMark`.

`PATCH` nhận `{ taskId, plannedStart, plannedEnd, actualStart, actualEnd }`. Chuỗi rỗng lưu `null`. Chỉ admin được sửa. Ngày không đúng `YYYY-MM-DD` thì trả 400 với message `Ngày không hợp lệ.`

- [ ] **Step 2: Implement the page**

`AppShell` title `Tiến độ`, subtitle `Ngày bắt đầu và kết thúc của từng hạng mục. Quá ngày kết thúc mà chưa xong thì là trễ.`

Bảng: mã, tên, bốn ngày, nhãn **Trễ** hoặc **Chưa lập kế hoạch** hoặc **Đúng hạn** hoặc **Xong**. Thanh ngang chỉ vẽ khi có cả `plannedStart` và `plannedEnd`. Nút lưu ghi **Lưu tiến độ**.

Menu nhóm Văn phòng, ngay sau Dự toán: `{ href: "/schedule", label: "Tiến độ" }`. Cùng mục đó nằm trong danh sách **Mục khác** vì điện thoại dùng `GROUPS`.

- [ ] **Step 3: Run the rule tests again**

Run: `npm test`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add src/app/api/projects/[id]/schedule/route.ts src/components/manage/ScheduleBoard.tsx src/app/schedule/page.tsx src/components/layout/AppShell.tsx
git commit -m "feat: show task schedule and late work"
```

### Task 4: Biên bản khi nghiệm thu có quyết định cuối

**Files:**
- Modify: `src/app/api/approvals/[id]/route.ts`
- Modify: component thẻ phiếu đang vẽ kết quả duyệt (chỗ hiện trạng thái phiếu nghiệm thu)

**Interfaces:**
- Consumes: `withinAcceptanceWindow`; kết quả `decide_measurement` đã có `certified`, `approval_status`, `awaiting_next_level`
- Produces: một dòng `acceptance_acts` cho mỗi phiếu nghiệm thu đã chốt

- [ ] **Step 1: Insert the act only after a final nghiệm thu decision**

Sau khi RPC thành công, nếu `entry_kind` là `nghiem_thu`, `awaiting_next_level` trống, và (`certified` đúng hoặc `approval_status` là `Rejected`):

- `result` là `chap_nhan` khi certified, ngược lại `khong_chap_nhan`
- `conclusion` là `Chấp nhận nghiệm thu` khi chấp nhận, là `reject_reason` khi từ chối
- `next_work_allowed` đúng chỉ khi chấp nhận
- `within_24h` = `withinAcceptanceWindow(created_at, approved_at)`
- người ký nhà thầu là người tạo phiếu, người ký giám sát là người vừa duyệt
- `place_text` là tên công trình
- `signer_subcontractor` để null ở đợt này

Nếu `measurement_id` đã có biên bản thì không tạo thêm và không đổi biên bản cũ.

Phiếu thực hiện và duyệt cấp giữa không vào nhánh này.

- [ ] **Step 2: Show the act on the slip**

Dưới phiếu nghiệm thu đã chốt, hiện: kết luận, **Trong hạn** hoặc **Trễ hạn 24 giờ**, tên người ký nhà thầu, tên người ký giám sát. Không hiện khối này với phiếu thực hiện.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/approvals/[id]/route.ts src/components/approvals
git commit -m "feat: write an acceptance act when nghiệm thu is decided"
```

### Task 5: Hồ sơ thanh toán

**Files:**
- Create: `src/app/api/payments/route.ts`
- Create: `src/app/api/payments/[id]/route.ts`
- Create: `src/components/manage/PaymentBoard.tsx`
- Create: `src/app/payments/page.tsx`
- Modify: `src/components/layout/AppShell.tsx`

**Interfaces:**
- Consumes: `canBillSlip`, `canBillChange`, `certificateTotals`
- Produces: `POST /api/payments`, `GET /api/payments?projectId=`, `POST /api/payments/[id]` với `{ action: "submit" | "confirm" }`

- [ ] **Step 1: Implement create**

`POST` body: `{ projectId, periodFrom, periodTo, retentionPercent, measurementIds, scopeChangeIds }`. Chỉ admin.

Lấy phiếu và phát sinh từ database. Bỏ qua id không thuộc công trình. Gọi `canBillSlip` / `canBillChange`. `alreadyBilled` đúng khi id đã có trong `payment_lines`. Nếu không còn dòng nào hợp lệ, trả 400 `Chưa có khối lượng đã nghiệm thu để thanh toán.`

Mã hồ sơ `TT-` cộng số `payment_cert_seq` đệm 5 chữ số. `party` là `chu_dau_tu`. Lưu gross, retention, net từ `certificateTotals`.

- [ ] **Step 2: Implement confirm**

`submit` chỉ từ `draft` sang `submitted`. `confirm` chỉ từ `draft` hoặc `submitted` sang `confirmed`. Hồ sơ không có dòng thì 400 `Hồ sơ chưa có dòng.`

- [ ] **Step 3: Implement the page**

Title **Thanh toán**. Subtitle `Chỉ khối lượng nghiệm thu đã chứng nhận và phát sinh đã duyệt.`

Người dùng chọn công trình, các phiếu được `canBillSlip`, các phát sinh `Approved` chưa lên hồ sơ, ô **Giữ lại %**, rồi bấm **Lập hồ sơ**. Hồ sơ nháp bấm **Trình** rồi **Xác nhận**. Menu Văn phòng, sau Tiến độ: `{ href: "/payments", label: "Thanh toán" }`.

- [ ] **Step 4: Run tests**

Run: `npm test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/app/api/payments src/components/manage/PaymentBoard.tsx src/app/payments/page.tsx src/components/layout/AppShell.tsx
git commit -m "feat: build a payment certificate from certified quantities"
```

### Task 6: Sự cố trên nhật ký

**Files:**
- Modify: `src/app/api/diaries/route.ts`
- Modify: `src/components/report/DiaryForm.tsx`

**Interfaces:**
- Consumes: cột `incident_note`, `remedy_note`
- Produces: hai ô trên form nhật ký

- [ ] **Step 1: Persist the two notes**

Trong nhánh ghi `diaries`, lưu `incident_note: body.incident_note || null` và `remedy_note: body.remedy_note || null`, cùng chỗ với `equipment_note`.

- [ ] **Step 2: Add the fields**

Hai ô chữ, nhãn **Sự cố** và **Cách xử lý**, đặt sau ô máy thi công. Placeholder của Sự cố: `Để trống nếu không có sự cố`.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/diaries/route.ts src/components/report/DiaryForm.tsx
git commit -m "feat: record site incidents and remedies in the diary"
```

### Task 7: Hướng dẫn khớp nút mới

**Files:**
- Modify: `src/components/guide/UserGuide.tsx`

**Interfaces:**
- Consumes: tên menu **Tiến độ**, **Thanh toán**, nút **Lưu tiến độ**, **Lập hồ sơ**, **Trình**, **Xác nhận**, ô **Sự cố**, **Cách xử lý**
- Produces: mục hướng dẫn đúng chữ trên màn hình

- [ ] **Step 1: Add two short sections**

Mục tiến độ nói: mở **Tiến độ**, nhập ngày, bấm **Lưu tiến độ**. Hạng mục quá ngày kết thúc mà chưa có ngày làm xong thì nhãn **Trễ**. Chưa nhập ngày kết thúc thì **Chưa lập kế hoạch**.

Mục thanh toán nói: mở **Thanh toán**, chỉ thấy phiếu nghiệm thu đã chứng nhận và phát sinh đã duyệt, bấm **Lập hồ sơ**, rồi **Trình** và **Xác nhận**.

Mục nhật ký thêm một bước: điền **Sự cố** và **Cách xử lý** nếu có.

Mục menu Văn phòng trong hướng dẫn thêm **Tiến độ** và **Thanh toán** vào danh sách.

- [ ] **Step 2: Commit**

```bash
git add src/components/guide/UserGuide.tsx
git commit -m "docs: describe schedule, payment, and incident fields in the guide"
```
