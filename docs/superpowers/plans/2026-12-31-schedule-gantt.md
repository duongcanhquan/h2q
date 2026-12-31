# Bảng tiến độ Gantt Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Màn Tiến độ đọc hạng mục đã có, hiện bảng Gantt có mũi tên và màu đúng, cho nhập ngày, xuất PDF A3 ngang.

**Architecture:** Hàm thuần trong `schedule-gantt.ts` tính số ngày, lịch, cây hạng mục, mũi tên và màu. GET `/api/projects/[id]/schedule` trả thêm các giá trị đó. `ScheduleBoard` đổi từ thẻ sang bảng. GET `/api/projects/[id]/schedule/pdf` vẽ cùng dữ liệu ra PDF. Catalog nhận thêm hạng mục cha. Luật `scheduleMark` và `assertScheduleSave` giữ nguyên.

**Tech Stack:** Next.js 16, React 19, Supabase, `pdf-lib`, font Noto Sans, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-31-schedule-gantt-design.md`

## Global Constraints

- Chữ trên màn hình tiếng Việt, câu khẳng định.
- Nút điện thoại cao tối thiểu 48px. Không dùng `<select>` trên màn Tiến độ; chọn cha bằng nút như `ChoiceButtons`.
- `scheduleMark`: chưa có `plannedEnd` thì `chua_len_kh`; có `actualEnd` thì `xong`; quá hạn chưa xong thì `tre`.
- Mũi tên chỉ khi đủ `plannedStart` và `plannedEnd`. Thiếu thì ghi **Chưa đủ ngày**, không vẽ mũi tên.
- Màu: đúng hạn `#00B0F0`, xong `#16A34A`, trễ `#DC2626`.
- Số ngày = kết thúc − bắt đầu + 1, đếm ngày lịch.
- Hiện trường không sửa ngày kế hoạch. Trễ phải có lý do.
- Không commit trừ khi người dùng yêu cầu. Không deploy trừ khi người dùng yêu cầu. Nếu deploy thì chỉ production.
- Trước mỗi task: `git fetch origin`. Nếu `origin/main` đã tiến, kéo về rồi mới sửa. Không sửa file chấm công / GPS / `MonthClock`. Nếu PR #2 đã vào `main`, giữ câu `20261231101000_run_gps_accuracy.sql` trong `docs/HE_THONG.md` và `supabase/README.md`.
- Không đụng: `src/lib/geo/clock-gate.ts`, `src/lib/construction/staff-clock.ts`, `src/app/api/attendance/mine/route.ts`, `src/components/manage/MonthClock.tsx`, migration GPS.

## Review Focus

- Có `plannedEnd` nhưng thiếu `plannedStart`: nhãn theo `scheduleMark`, không có mũi tên, có chữ **Chưa đủ ngày**. Task 1.
- Mã `2.1` chưa gắn `parentId`, cùng công trình có mã `2`: hiện dưới `2`. Task 1.
- Đổi công trình khi bảng đang mở: không giữ mũi tên công trình trước. Task 4.
- Xuất PDF khi chưa chọn công trình: không tải file. Task 5.
- Hiện trường gửi `plannedStart` trong PATCH: máy chủ bỏ qua, giữ ngày kế hoạch cũ. Task 3, đã có sẵn trên route; test không được làm mất.

## File map

- Create: `h2q-fastcons-app/src/lib/construction/schedule-gantt.ts` — tính Gantt dùng chung màn hình và PDF.
- Create: `h2q-fastcons-app/src/lib/construction/schedule-gantt.test.ts`
- Create: `h2q-fastcons-app/src/lib/construction/schedule-pdf.ts` — vẽ PDF A3 ngang.
- Create: `h2q-fastcons-app/src/fonts/NotoSans-Regular.ttf` và `NotoSans-Bold.ttf`
- Create: `h2q-fastcons-app/src/app/api/projects/[id]/schedule/pdf/route.ts`
- Modify: `h2q-fastcons-app/src/app/api/projects/[id]/schedule/route.ts` — sắp xếp tự nhiên, trả `days`, `depth`, `arrow`.
- Modify: `h2q-fastcons-app/src/components/manage/ScheduleBoard.tsx` — bảng Gantt, nhập theo dòng, xuất PDF, thêm hạng mục.
- Modify: `h2q-fastcons-app/src/app/api/projects/[id]/catalog/route.ts` — nhận `parentId`, gắn nhóm cho cha.
- Modify: `h2q-fastcons-app/src/components/layout/AppShell.tsx` — dùng `wide` trên `/schedule`.
- Modify: `h2q-fastcons-app/src/app/schedule/page.tsx` — giữ `wide`.
- Modify: `h2q-fastcons-app/package.json` — thêm `pdf-lib`.
- Modify: `h2q-fastcons-app/src/components/guide/UserGuide.tsx`
- Modify: `h2q-fastcons-app/src/lib/construction/screen-copy.test.ts`
- Modify: `docs/HE_THONG.md` — một câu về bảng Tiến độ, không xóa câu SQL đang có.

---

### Task 1: Hàm Gantt dùng chung

**Files:**
- Create: `h2q-fastcons-app/src/lib/construction/schedule-gantt.ts`
- Test: `h2q-fastcons-app/src/lib/construction/schedule-gantt.test.ts`

**Interfaces:**
- Consumes: `scheduleMark` từ `rules.ts`; `today` dạng `YYYY-MM-DD`.
- Produces:
  - `type GanttTask = { id: string; code: string; subject: string; parentId: string | null; isGroup: boolean; plannedStart: string | null; plannedEnd: string | null; actualStart: string | null; actualEnd: string | null; delayReason: string | null; recoveryNote: string | null }`
  - `inclusiveDays(start: string | null, end: string | null): number | null`
  - `compareTaskCode(a: string, b: string): number`
  - `resolveParentId(task: GanttTask, all: GanttTask[]): string | null`
  - `orderGanttTasks(all: GanttTask[]): (GanttTask & { parentId: string | null; depth: number; visualGroup: boolean })[]`
  - `ganttDays(tasks: GanttTask[], today: string): string[]`
  - `ganttArrow(task: GanttTask, today: string): { start: string; end: string; color: string; incomplete: boolean } | { start: null; end: null; color: null; incomplete: true }`
  - `ARROW_COLOR = { dung_han: "#00B0F0", xong: "#16A34A", tre: "#DC2626" }`

- [ ] **Step 1: Write the failing test**

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { compareTaskCode, ganttArrow, ganttDays, inclusiveDays, orderGanttTasks } from "./schedule-gantt.ts";

test("số ngày tính cả ngày đầu và ngày cuối", () => {
  assert.equal(inclusiveDays("2027-01-04", "2027-01-08"), 5);
  assert.equal(inclusiveDays("2027-01-04", "2027-01-04"), 1);
  assert.equal(inclusiveDays("2027-01-04", null), null);
});

test("mã 2.1 đứng dưới 2, HM-10 đứng sau HM-2", () => {
  assert.ok(compareTaskCode("2", "2.1") < 0);
  assert.ok(compareTaskCode("HM-2", "HM-10") < 0);
  const rows = orderGanttTasks([
    { id: "b", code: "2.1", subject: "Con", parentId: null, isGroup: false, plannedStart: "2027-01-04", plannedEnd: "2027-01-08", actualStart: null, actualEnd: null, delayReason: null, recoveryNote: null },
    { id: "a", code: "2", subject: "Cha", parentId: null, isGroup: false, plannedStart: "2027-01-04", plannedEnd: "2027-01-25", actualStart: null, actualEnd: null, delayReason: null, recoveryNote: null },
  ]);
  assert.deepEqual(rows.map((row) => row.code), ["2", "2.1"]);
  assert.equal(rows[1].parentId, "a");
  assert.equal(rows[1].depth, 1);
  assert.equal(rows[0].visualGroup, true);
});

test("đủ ngày mới có mũi tên, thiếu bắt đầu thì chưa đủ ngày", () => {
  const late = ganttArrow({ id: "1", code: "1", subject: "A", parentId: null, isGroup: false, plannedStart: "2026-12-01", plannedEnd: "2026-12-01", actualStart: null, actualEnd: null, delayReason: "Mưa", recoveryNote: null }, "2026-12-14");
  assert.equal(late.color, "#DC2626");
  const missing = ganttArrow({ id: "1", code: "1", subject: "A", parentId: null, isGroup: false, plannedStart: null, plannedEnd: "2026-12-01", actualStart: null, actualEnd: null, delayReason: "Mưa", recoveryNote: null }, "2026-12-14");
  assert.equal(missing.incomplete, true);
  assert.equal(missing.color, null);
});

test("lịch lấy từ ngày sớm nhất tới muộn nhất, cộng một ngày mỗi phía", () => {
  const days = ganttDays([{ id: "1", code: "1", subject: "A", parentId: null, isGroup: false, plannedStart: "2027-01-04", plannedEnd: "2027-01-06", actualStart: null, actualEnd: null, delayReason: null, recoveryNote: null }], "2026-12-31");
  assert.equal(days[0], "2027-01-03");
  assert.equal(days.at(-1), "2027-01-07");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --test src/lib/construction/schedule-gantt.test.ts`  
Working directory: `h2q-fastcons-app`  
Expected: FAIL, không thấy `schedule-gantt.ts`.

- [ ] **Step 3: Write `schedule-gantt.ts`**

`inclusiveDays` dùng UTC như `calendarDaysAfter`. `compareTaskCode` tách số và chữ. `resolveParentId`: có `parentId` thì dùng; không thì tìm mã cha với `code.startsWith(cha + ".")` hoặc `cha + "/"`, chọn cha dài nhất. `orderGanttTasks` xếp cha rồi con, `depth` 0/1. `visualGroup` khi `isGroup` hoặc có con. `ganttDays`: min/max mọi ngày kế hoạch và thực tế, ±1 ngày; không có ngày thì cả tháng của `today`. `ganttArrow`: thiếu start hoặc end thì `incomplete: true`; đủ thì màu theo `scheduleMark`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --experimental-strip-types --test src/lib/construction/schedule-gantt.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit** — bỏ qua trừ khi người dùng bảo commit.

---

### Task 2: GET tiến độ trả cây và lịch

**Files:**
- Modify: `h2q-fastcons-app/src/app/api/projects/[id]/schedule/route.ts`
- Test: `h2q-fastcons-app/src/lib/construction/screen-copy.test.ts`

**Interfaces:**
- Consumes: Task 1 `orderGanttTasks`, `ganttDays`, `ganttArrow`, `inclusiveDays`.
- Produces: JSON `{ project, days: string[], tasks: Array<task cũ & { days: number | null; depth: number; visualGroup: boolean; parentId: string | null; arrowStart: string | null; arrowEnd: string | null; arrowColor: string | null; incomplete: boolean }> }`

- [ ] **Step 1: Write the failing test**

Trong `screen-copy.test.ts`:

```ts
test("API tiến độ trả lịch ngày và mũi tên", () => {
  const route = read("app/api/projects/[id]/schedule/route.ts");
  assert.match(route, /orderGanttTasks/);
  assert.match(route, /ganttDays/);
  assert.match(route, /ganttArrow/);
  assert.match(route, /inclusiveDays/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --test src/lib/construction/screen-copy.test.ts`  
Expected: FAIL, route chưa gọi các hàm Gantt.

- [ ] **Step 3: Update GET schedule**

Giữ nguyên quyền GET. Sau khi map `scheduleMark`, chạy `orderGanttTasks`. Mỗi dòng thêm `days`, `depth`, `visualGroup`, `parentId` đã suy, `arrowStart`, `arrowEnd`, `arrowColor`, `incomplete`. Trả thêm `days: ganttDays(...)`. PATCH giữ nguyên, kể cả `fieldOnly` bỏ ngày kế hoạch.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --experimental-strip-types --test src/lib/construction/screen-copy.test.ts src/lib/construction/schedule-gantt.test.ts src/lib/construction/rules.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit** — bỏ qua trừ khi người dùng bảo commit.

---

### Task 3: Giữ luật lưu và quyền hiện trường

**Files:**
- Modify: không đổi luật PATCH trừ khi test lộ lỗ.
- Test: `h2q-fastcons-app/src/lib/construction/screen-copy.test.ts`

**Interfaces:**
- Consumes: PATCH hiện có, `fieldOnly`.
- Produces: không đổi chữ ký PATCH.

- [ ] **Step 1: Write the failing test**

```ts
test("hiện trường không ghi ngày kế hoạch, trễ phải có lý do", () => {
  const route = read("app/api/projects/[id]/schedule/route.ts");
  assert.match(route, /fieldOnly/);
  assert.match(route, /assertScheduleSave/);
  assert.match(route, /actual_start: dates.actual_start/);
});
```

- [ ] **Step 2: Run test**

Run: `node --experimental-strip-types --test src/lib/construction/screen-copy.test.ts`  
Expected: PASS nếu route còn nguyên; nếu FAIL thì sửa route cho khớp, không nới quyền.

- [ ] **Step 3: Chỉ sửa nếu test đỏ.**

- [ ] **Step 4: Chạy lại test, PASS.**

- [ ] **Step 5: Commit** — bỏ qua trừ khi người dùng bảo commit.

---

### Task 4: Màn Tiến độ thành bảng Gantt

**Files:**
- Modify: `h2q-fastcons-app/src/components/manage/ScheduleBoard.tsx`
- Modify: `h2q-fastcons-app/src/components/layout/AppShell.tsx`
- Test: `h2q-fastcons-app/src/lib/construction/screen-copy.test.ts`

**Interfaces:**
- Consumes: GET Task 2.
- Produces: bảng có **Xuất PDF**, dòng mở phần nhập, **Lưu tiến độ**, thêm hạng mục cho quản lý.

- [ ] **Step 1: Write the failing test**

```ts
test("màn tiến độ hiện bảng Gantt và xuất PDF", () => {
  const board = read("components/manage/ScheduleBoard.tsx");
  assert.match(board, /TIẾN ĐỘ THI CÔNG/);
  assert.match(board, /Xuất PDF/);
  assert.match(board, /Số ngày/);
  assert.match(board, /Chưa đủ ngày/);
  assert.match(board, /schedule\/pdf/);
  assert.equal(board.includes("<select"), false);
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /wide/);
  assert.equal(shell.includes("wide: _wide = false"), false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --test src/lib/construction/screen-copy.test.ts`  
Expected: FAIL

- [ ] **Step 3: Implement the board and wide shell**

`ScheduleBoard`: chọn công trình; nút **Xuất PDF** `disabled` khi chưa có `project`; bảng cuộn ngang, cột STT và tên dính trái; mũi tên CSS theo `arrowStart`/`arrowEnd`/`arrowColor`; dòng `incomplete` ghi **Chưa đủ ngày**; bấm dòng mở 4 ngày + lý do + biện pháp; `canPlan`/`canActual` như cũ; một nút **Lưu tiến độ** gửi các dòng đã sửa, `askConfirm`, báo đã lưu, `invalidate` rồi tải lại. Đổi `project` thì xóa `tasks` trước khi tải. Quản lý thêm hạng mục: mã, tên, nút chọn cha, POST catalog. `AppShell`: nhận `wide`, `/schedule` bỏ giới hạn hẹp. Không dùng `<select>`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --experimental-strip-types --test src/lib/construction/screen-copy.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit** — bỏ qua trừ khi người dùng bảo commit.

---

### Task 5: PDF A3 ngang

**Files:**
- Create: `h2q-fastcons-app/src/lib/construction/schedule-pdf.ts`
- Create: `h2q-fastcons-app/src/app/api/projects/[id]/schedule/pdf/route.ts`
- Create: `h2q-fastcons-app/src/fonts/NotoSans-Regular.ttf`, `NotoSans-Bold.ttf`
- Modify: `h2q-fastcons-app/package.json`
- Test: `h2q-fastcons-app/src/lib/construction/schedule-gantt.test.ts` hoặc `schedule-pdf.test.ts`

**Interfaces:**
- Consumes: cùng dữ liệu GET Task 2; quyền giống GET schedule (`requireUser`, `assignedIds`, `denyHiddenSiteWork`).
- Produces: `buildSchedulePdf(input: { projectName: string; projectCode: string; days: string[]; tasks: ... }): Promise<Uint8Array>`  
  Route trả `content-type: application/pdf`, `content-disposition: attachment; filename="tien-do-[code].pdf"`. Trang A3 ngang: 1190.55 x 841.89 pt.

- [ ] **Step 1: Write the failing test**

```ts
test("PDF tiến độ khổ A3 ngang và có tiếng Việt", async () => {
  const { buildSchedulePdf } = await import("./schedule-pdf.ts");
  const bytes = await buildSchedulePdf({
    projectName: "Lắp vách Tầng 1 Nhà Máy 4",
    projectCode: "CT-370",
    days: ["2027-01-04", "2027-01-05"],
    tasks: [{ code: "1", subject: "Chuyển vách", depth: 0, visualGroup: false, plannedStart: "2027-01-04", plannedEnd: "2027-01-05", days: 2, mark: "dung_han", lateDays: 0, arrowStart: "2027-01-04", arrowEnd: "2027-01-05", arrowColor: "#00B0F0", incomplete: false }],
  });
  const text = Buffer.from(bytes).toString("latin1");
  assert.match(text, /^%PDF/);
  assert.match(text, /\/MediaBox \[0 0 1190\.55 841\.89\]/);
});
```

Thêm test đọc route: có `application/pdf`, `tien-do-`, `denyHiddenSiteWork`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --experimental-strip-types --test src/lib/construction/schedule-pdf.test.ts`  
Expected: FAIL

- [ ] **Step 3: Add pdf-lib, fonts, builder, route**

`npm install pdf-lib` trong `h2q-fastcons-app`. Tải Noto Sans Regular/Bold vào `src/fonts`. `buildSchedulePdf` nhúng font, vẽ tiêu đề **TIẾN ĐỘ THI CÔNG**, tên công trình, cột, lịch, mũi tên đúng màu, ghi chú spec. Nhiều ngày thì sang trang, lặp STT và tên. Dòng `incomplete` không vẽ mũi tên. Route dùng lại truy vấn GET schedule.

- [ ] **Step 4: Run tests**

Run: `node --experimental-strip-types --test src/lib/construction/schedule-pdf.test.ts src/lib/construction/screen-copy.test.ts`  
Expected: PASS. Mở file PDF mẫu nếu test ghi ra được, thấy dấu tiếng Việt.

- [ ] **Step 5: Commit** — bỏ qua trừ khi người dùng bảo commit.

---

### Task 6: Thêm hạng mục cha trên catalog

**Files:**
- Modify: `h2q-fastcons-app/src/app/api/projects/[id]/catalog/route.ts`
- Test: `h2q-fastcons-app/src/lib/construction/screen-copy.test.ts`

**Interfaces:**
- Consumes: POST catalog `kind: "task"`.
- Produces: nhận thêm `parentId?: string`. Nếu có cha cùng công trình: lưu `parent_id`, đặt cha `is_group = true`.

- [ ] **Step 1: Write the failing test**

```ts
test("thêm hạng mục nhận cha và đánh dấu nhóm", () => {
  const catalog = read("app/api/projects/[id]/catalog/route.ts");
  assert.match(catalog, /parent_id/);
  assert.match(catalog, /is_group/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Expected: FAIL

- [ ] **Step 3: Update catalog POST**

Giữ `requireDuty("quan_ly")`. `parentId` trống thì như cũ. Có `parentId` thì kiểm tra cha thuộc cùng `project_id`, không thì 404. Insert `parent_id`. Update cha `is_group: true`.

- [ ] **Step 4: Run test, PASS**

- [ ] **Step 5: Commit** — bỏ qua trừ khi người dùng bảo commit.

---

### Task 7: Hướng dẫn, tài liệu, kiểm chỗ liên quan

**Files:**
- Modify: `h2q-fastcons-app/src/components/guide/UserGuide.tsx`
- Modify: `docs/HE_THONG.md`
- Test: `screen-copy.test.ts`; chạy lại test báo cáo ngày / quyền đường `/schedule`

**Interfaces:**
- Consumes: màn và PDF đã xong.
- Produces: hướng dẫn nhập ngày, đọc màu, xuất PDF.

- [ ] **Step 1: Write the failing test**

```ts
test("hướng dẫn nói bảng tiến độ và xuất PDF", () => {
  const guide = read("components/guide/UserGuide.tsx");
  assert.match(guide, /Xuất PDF/);
  assert.match(guide, /mũi tên/);
});
```

- [ ] **Step 2: Run test to verify it fails**

- [ ] **Step 3: Update guide and HE_THONG**

Câu hướng dẫn: mở **Tiến độ**, nhập ngày, đủ ngày thì có mũi tên, **Xuất PDF** khổ ngang. `HE_THONG.md`: thêm một câu Tiến độ hiện bảng Gantt; không xóa danh sách SQL hiện có, kể cả GPS accuracy nếu đã có.

- [ ] **Step 4: Full verification**

Trong `h2q-fastcons-app`:

- `npm test` — tất cả PASS, số test không giảm so với trước khi làm; nếu PR #2 đã vào `main` thì giữ test GPS của bản đó.
- `npx tsc --noEmit`
- `npm run build`

Đối chiếu tay trên code, không cần production:

- `SiteDay.tsx` vẫn bỏ `isGroup` khi PATCH tiến độ.
- `ProjectGrid.tsx` vẫn đọc `/schedule`.
- `scheduleMark` test cũ vẫn PASS.
- File chấm công không nằm trong diff, trừ khi `origin/main` đã nhận PR #2 từ trước.

- [ ] **Step 5: Commit** — bỏ qua trừ khi người dùng bảo commit.

---

## Self-review

- Spec màn Gantt, nhập, PDF, quét hạng mục, nhóm, màu, quyền, ghi chú: Task 1–6.
- Spec chỗ liên quan SiteDay / sổ / luật trễ: Task 3 và 7.
- Bản song song GPS: Global Constraints, không có task sửa file chấm công.
- Tên hàm Task 1 khớp Task 2 và 5.
- Review Focus đã gắn task.
