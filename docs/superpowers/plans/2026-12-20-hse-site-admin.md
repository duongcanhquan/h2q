# Hồ sơ vào cổng và admin hiện trường Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm ô quyền admin hiện trường và an toàn, tách hồ sơ lương khỏi giấy hiện trường, ghi giấy người/máy/công trình kèm ảnh hoặc scan, danh sách vào cổng và danh sách theo ngày, theo dõi thiếu hạn. Không chặn chạy việc.

**Architecture:** Luật giấy và danh sách nằm trong `papers.ts`. Ô quyền `an_toan` mở cửa `/gate`. API `/api/papers` đọc ghi giấy và danh sách. Ảnh và PDF đi qua `/api/photos`. SQL mới thêm cột, bảng và quyền dòng.

**Tech Stack:** Next.js 16, Supabase, `node --experimental-strip-types --test`

**Spec:** `h2q/docs/superpowers/specs/2026-12-20-hse-site-admin-design.md`

## Global Constraints

- Giấy nộp lúc chuẩn bị hoặc theo ngày. Chỉ ghi nhận và nhắc. Không chặn **Bắt đầu chạy**, chấm công hay báo cáo ngày.
- Ô mới: `an_toan`. Nhãn: Admin hiện trường và an toàn.
- Nhân sự giữ tài khoản, đội, lương, CCCD. Kế toán không sửa giấy hiện trường và không nhận danh sách giấy an toàn từ API lương.
- Loại giấy người: `cccd`, `the_atvsld`, `kham_suc_khoe`, `bao_hiem_tai_nan`, `giay_vao_cong`.
- Loại giấy máy: `bang_lai_may`, `kiem_dinh`, `dang_ky_xe`, `giay_vao_cong`.
- Loại giấy công trình: `noi_quy_nha_may`, `danh_sach_vao_cong`, `giay_vao_cong`.
- Trạng thái: `thieu`, `sap_het`, `het_han`, `du`. Hạn 30 ngày.
- Không commit trừ khi người dùng yêu cầu.
- SQL mới: `supabase/migrations/20261220160000_site_papers.sql`. Không sửa file gốc.

## Review Focus

- Người chỉ có ô kế toán mở `/api/payroll`: không còn mảng giấy an toàn, không sửa được giấy.
- Người chỉ có ô `an_toan` mở `/people` và `/cash`: bị chặn. Mở `/gate`: được.
- Giấy hết hạn hôm qua: `het_han`, kể cả khi thiếu ảnh.
- Bấm lấy danh sách khi công trình chưa có người gắn: danh sách cổng giữ nguyên, không tạo giấy trống.
- Ngày chưa có nhật ký: danh sách hạng mục lấy hạng mục đang mở của công trình, không lấy hạng mục đã xong.

## File map

- Create: `src/lib/construction/papers.ts`, `papers.test.ts`
- Create: `src/app/api/papers/route.ts`
- Create: `src/app/gate/page.tsx`, `src/components/manage/GateBoard.tsx`, `src/components/manage/PaperCapture.tsx`
- Create: `supabase/migrations/20261220160000_site_papers.sql`
- Modify: `duties.ts`, `duties.test.ts`, `payroll/route.ts`, `photos/route.ts`, `PeopleBoard.tsx`, `AppShell.tsx`, `database.types.ts`, `UserGuide.tsx`, `HE_THONG.md`, `supabase/README.md`, `admin/overview/route.ts`

---

### Task 1: Luật giấy và danh sách

**Files:**
- Create: `src/lib/construction/papers.ts`
- Test: `src/lib/construction/papers.test.ts`

**Interfaces:**
- Produces: `PERSON_PAPER_KINDS`, `MACHINE_PAPER_KINDS`, `PROJECT_PAPER_KINDS`, `TRACKED_PERSON_KINDS`, `TRACKED_MACHINE_KINDS`, `paperKindLabel(kind)`, `paperStatus(paper, today)`, `canEditPersonPapers(role, duties)`, `canEditGate(role, duties)`, `canSeePapers(role, duties)`, `canSeePayrollSafety(role, duties)`, `fillMissingIds(have, add)`, `presentWorkerIds(rows)`, `dayTaskIds(diaryTaskIds, openTaskIds)`

- [ ] **Step 1: Write the failing test**

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canEditGate,
  canEditPersonPapers,
  canSeePapers,
  canSeePayrollSafety,
  dayTaskIds,
  fillMissingIds,
  paperStatus,
  presentWorkerIds,
} from "./papers.ts";

test("giấy thiếu, sắp hết, hết hạn và đủ", () => {
  assert.equal(paperStatus(null, "2026-12-20"), "thieu");
  assert.equal(paperStatus({ number: "001", fileUrl: "", expiresOn: "2027-01-01" }, "2026-12-20"), "thieu");
  assert.equal(paperStatus({ number: "001", fileUrl: "https://x/a.jpg", expiresOn: "2026-12-19" }, "2026-12-20"), "het_han");
  assert.equal(paperStatus({ number: "001", fileUrl: "https://x/a.jpg", expiresOn: "2027-01-10" }, "2026-12-20"), "sap_het");
  assert.equal(paperStatus({ number: "001", fileUrl: "https://x/a.jpg", expiresOn: "2028-03-01" }, "2026-12-20"), "du");
  assert.equal(paperStatus({ number: "", fileUrl: "https://x/a.jpg", expiresOn: "" }, "2026-12-20"), "du");
});

test("tách quyền hồ sơ lương và giấy hiện trường", () => {
  assert.equal(canEditPersonPapers("engineer", ["nhan_su"]), true);
  assert.equal(canEditPersonPapers("engineer", ["an_toan"]), true);
  assert.equal(canEditPersonPapers("engineer", ["ke_toan_truong"]), false);
  assert.equal(canEditGate("engineer", ["nhan_su"]), false);
  assert.equal(canEditGate("engineer", ["an_toan"]), true);
  assert.equal(canSeePapers("engineer", ["quan_ly"]), true);
  assert.equal(canSeePapers("engineer", ["ke_toan"]), false);
  assert.equal(canSeePayrollSafety("engineer", ["ke_toan"]), false);
  assert.equal(canSeePayrollSafety("engineer", ["nhan_su"]), true);
});

test("lấy danh sách không tạo dòng trùng và không bịa giấy", () => {
  assert.deepEqual(fillMissingIds(["a"], ["a", "b"]), ["b"]);
  assert.deepEqual(fillMissingIds(["a"], []), []);
  assert.deepEqual(presentWorkerIds([{ workerId: "a", status: "Có mặt" }, { workerId: "b", status: "Vắng" }]), ["a"]);
  assert.deepEqual(dayTaskIds(["t1"], ["t1", "t2"]), ["t1"]);
  assert.deepEqual(dayTaskIds([], ["t2", "t3"]), ["t2", "t3"]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --test src/lib/construction/papers.test.ts`
Expected: FAIL because `papers.ts` is missing

- [ ] **Step 3: Implement `papers.ts` with the signatures above**

`paperStatus`: null or missing file → `thieu` unless already `het_han`. Expiry before today → `het_han`. Expiry within 30 days → `sap_het`. Else `du` if file or number exists.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --experimental-strip-types --test src/lib/construction/papers.test.ts`
Expected: PASS

---

### Task 2: Ô quyền `an_toan`

**Files:**
- Modify: `src/lib/construction/duties.ts`
- Test: `src/lib/construction/duties.test.ts`
- Modify: `src/app/api/admin/overview/route.ts`

**Interfaces:**
- Consumes: `Duty` includes `an_toan`
- Produces: `pathDuties("/gate")` = `["an_toan", "nhan_su", "quan_ly"]`; `/people` unchanged

- [ ] **Step 1: Write the failing test** in `duties.test.ts`

```ts
assert.equal(canOpenPath("engineer", ["an_toan"], "/gate"), true);
assert.equal(canOpenPath("engineer", ["nhan_su"], "/gate"), true);
assert.equal(canOpenPath("engineer", ["quan_ly"], "/gate"), true);
assert.equal(canOpenPath("engineer", ["thi_cong"], "/gate"), false);
assert.equal(canOpenPath("engineer", ["an_toan"], "/people"), false);
assert.equal(canOpenPath("engineer", ["an_toan"], "/cash"), false);
assert.equal(canOpenPath("engineer", ["ke_toan"], "/gate"), false);
assert.deepEqual(cleanDuties(["an_toan", "nhan_su"]), ["nhan_su", "an_toan"]);
```

`cleanDuties` keeps `DUTY_IDS` order, so put `an_toan` after `nhan_su`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --test src/lib/construction/duties.test.ts`
Expected: FAIL `/gate` is open or `an_toan` dropped

- [ ] **Step 3: Add `an_toan` to `DUTY_IDS`, group Nhân sự, and `pathDuties`**

Copy for the checkbox: opens Hồ sơ vào cổng; closed: không cấp tài khoản, không sửa lương, không thấy đơn giá, không vào sổ quỹ.

- [ ] **Step 4: Run duties tests**

Expected: PASS

---

### Task 3: SQL giấy và danh sách

**Files:**
- Create: `supabase/migrations/20261220160000_site_papers.sql`
- Modify: `src/lib/supabase/database.types.ts`

**Interfaces:**
- Produces tables `machine_papers`, `project_papers`, `gate_people`, `gate_machines`, `day_vehicles`
- `worker_safety` gains `kind`, `paper_no`, `file_url`

- [ ] **Step 1: Write the migration**

Constraint duties includes `ke_toan_truong` and `an_toan`. Recreate `worker_safety` policies: read `nhan_su`, `an_toan`, `quan_ly`; write `nhan_su`, `an_toan`. New tables: read those three; write `an_toan` (admin via `has_duty`? `has_duty` is true for admin). Grant authenticated.

- [ ] **Step 2: Add row types** to `database.types.ts`

---

### Task 4: API giấy, lương và ảnh

**Files:**
- Create: `src/app/api/papers/route.ts`
- Modify: `src/app/api/payroll/route.ts`
- Modify: `src/app/api/photos/route.ts`
- Modify: `src/lib/api/client.ts`

**Interfaces:**
- Consumes helpers from Task 1
- GET `/api/papers?project=&date=` returns `{ projects, people, machines, papers, gatePeople, gateMachines, dayPeople, dayTasks, dayVehicles, canEditPerson, canEditGate }`
- POST kinds: `fill_gate`, `gate_person`, `gate_person_remove`, `gate_machine`, `gate_machine_remove`, `person_paper`, `person_paper_remove`, `machine_paper`, `machine_paper_remove`, `project_paper`, `project_paper_remove`, `fill_day`, `day_vehicle`, `day_vehicle_remove`

- [ ] **Step 1: Payroll GET omits `safety` unless `canSeePayrollSafety`. POST safety requires `canEditPersonPapers`. Accept `kind`, `paper_no`, `file_url`, `issued_on`. Title falls back to `paperKindLabel(kind)`.**

- [ ] **Step 2: Photos allow `an_toan` and `nhan_su`, accept PDF, honor `folder` query.**

- [ ] **Step 3: Implement `/api/papers` using membership via `projectByCode`. Do not call `denyHiddenSiteWork`.**

`fill_gate` inserts missing `project_staff` workers and equipment with that `project_id`. `fill_day` inserts missing gate machines into `day_vehicles` for the date. People and tasks on the day view are computed, not stored.

---

### Task 5: Màn Hồ sơ vào cổng và hồ sơ người

**Files:**
- Create: `src/components/manage/PaperCapture.tsx`, `GateBoard.tsx`, `src/app/gate/page.tsx`
- Modify: `PeopleBoard.tsx`, `AppShell.tsx`

- [ ] **Step 1: PaperCapture** with Chụp ảnh, Tải ảnh, Tải file. Uses `/api/photos`.

- [ ] **Step 2: GateBoard** three parts: Theo dõi, Vào cổng, Theo ngày. Buttons **Lấy người và máy đang gắn** and **Lấy việc và người trong ngày**.

- [ ] **Step 3: PeopleBoard** hides safety unless `canSeeSafety`. Kind select, issued date, PaperCapture. Menu **Hồ sơ vào cổng** under Thi công.

---

### Task 6: Hướng dẫn và kiểm tra

**Files:**
- Modify: `UserGuide.tsx`, `h2q/docs/HE_THONG.md`, `supabase/README.md`

- [ ] **Step 1: Document the new duty, screen, and SQL file.**

- [ ] **Step 2: Run `npm test` and `npx tsc --noEmit`.**

Expected: tests pass, tsc clean. Browser only if `.env.local` exists.
