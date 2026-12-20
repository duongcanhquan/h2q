# Trang quy định nhà máy Meiko và thẻ phạt MTE Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trang `/rules` công khai, đủ nội dung MTE và Meiko đã đọc, link trên màn đăng nhập và đầu menu.

**Architecture:** Luật điểm và tìm kiếm nằm trong `src/lib/rules/`. Nội dung tĩnh trong cùng thư mục. Trang `/rules` không bọc AppShell. `proxy.ts` cho `/rules` đi qua khi chưa đăng nhập.

**Tech Stack:** Next.js 16, `node --experimental-strip-types --test`

**Spec:** `h2q/docs/superpowers/specs/2026-12-20-meiko-mte-rules-design.md`

## Global Constraints

- Thẻ phạt vận hành theo MTE. SS Meiko không dùng để chấm H2Q.
- `/rules` không cần đăng nhập.
- Link đăng nhập: **Đọc quy định nhà máy**. Menu: **Quy định nhà máy** ngay đầu.
- Không commit trừ khi người dùng yêu cầu.
- Không bịa nội dung các mã chưa có file.

## Review Focus

- Chưa đăng nhập mở `/rules`: vào được, không bị đẩy về `/login`.
- Điểm ngày 70: thẻ cam. Điểm ngày 71: thẻ đỏ. Ba lỗi 15 điểm trong ngày: thẻ đỏ dù tổng dưới 70.
- Tái phạm lần 2 lỗi 10 điểm: 12. Lần 3: 15. Thảm họa không nhân hệ số.
- Tìm `dây an toàn` ra lỗi nhóm 4. Tìm `Z2701` mở tab sử dụng lửa.
- Người chỉ có ô kế toán vẫn thấy mục menu Quy định nhà máy.

## File map

- Create: `src/lib/rules/score.ts`, `score.test.ts`, `catalog.ts`, `search.ts`, `search.test.ts`, `meiko.ts`, `public-path.ts`
- Create: `src/app/rules/page.tsx`, `src/components/rules/RulesBoard.tsx`, `RuleCards.tsx`, `RuleMotion.tsx`
- Modify: `proxy.ts`, `LoginForm.tsx`, `AppShell.tsx`, `duties.ts`, `duties.test.ts`, `UserGuide.tsx`, `HE_THONG.md`

---

### Task 1: Luật điểm MTE

**Files:**
- Create: `src/lib/rules/score.ts`
- Test: `src/lib/rules/score.test.ts`

**Interfaces:**
- Produces: `repeatPoints(base: number, occurrence: number): number`, `cardFromScores(input: { day: number; week: number; month: number; fifteenCount: number }): CardId`, `worseCard(a: CardId, b: CardId): CardId`, `CARD_BANDS`

- [ ] **Step 1: Write the failing test**

```ts
test("ngưỡng ngày tuần tháng và ba lỗi 15 điểm", () => {
  assert.equal(cardFromScores({ day: 25, week: 100, month: 300, fifteenCount: 0 }), "cai_tien");
  assert.equal(cardFromScores({ day: 26, week: 0, month: 0, fifteenCount: 0 }), "vang");
  assert.equal(cardFromScores({ day: 70, week: 0, month: 0, fifteenCount: 0 }), "cam");
  assert.equal(cardFromScores({ day: 71, week: 0, month: 0, fifteenCount: 0 }), "do");
  assert.equal(cardFromScores({ day: 45, week: 0, month: 0, fifteenCount: 3 }), "do");
  assert.equal(cardFromScores({ day: 10, week: 281, month: 0, fifteenCount: 0 }), "cam");
  assert.equal(cardFromScores({ day: 10, week: 10, month: 1501, fifteenCount: 0 }), "do");
});

test("tái phạm 1,2 rồi 1,5 không lũy tiến", () => {
  assert.equal(repeatPoints(10, 1), 10);
  assert.equal(repeatPoints(10, 2), 12);
  assert.equal(repeatPoints(10, 3), 15);
  assert.equal(repeatPoints(10, 4), 15);
  assert.equal(repeatPoints(7, 2), 8.4);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL missing `score.ts`

- [ ] **Step 3: Implement `score.ts`**

- [ ] **Step 4: Run test to verify it passes**

- [ ] **Step 5: Không commit**

### Task 2: Danh mục, tìm kiếm, đường công khai

**Files:**
- Create: `catalog.ts`, `search.ts`, `search.test.ts`, `public-path.ts`, `meiko.ts`
- Modify: `duties.ts`, `duties.test.ts`, `proxy.ts`

**Interfaces:**
- Produces: `VIOLATIONS` length 264, `GROUPS` length 16, `DISASTERS` length 15, `searchRules(query: string): SearchHit[]`, `isPublicPath(pathname: string): boolean`

- [ ] **Step 1: Write the failing test** for 264 lỗi, tìm `60` ra lỗi dây an toàn, tìm `Z2701` ra tab `lua`, `isPublicPath("/rules")` true, `canOpenPath(..., "/rules")` true với mọi ô.

- [ ] **Step 2: Run to fail**

- [ ] **Step 3: Generate catalog from Excel, write search and public path, mở proxy và duties**

- [ ] **Step 4: Tests pass**

### Task 3: Trang đọc, login, menu

**Files:**
- Create: `src/app/rules/page.tsx`, `RulesBoard.tsx`, `RuleCards.tsx`, `RuleMotion.tsx`
- Modify: `LoginForm.tsx`, `AppShell.tsx`, `UserGuide.tsx`, `HE_THONG.md`

Trang có 10 tab, ô tìm, bốn thẻ MTE, hình động. Login và menu gắn link.

- [ ] **Step 1: Dựng trang và gắn link**

- [ ] **Step 2: `npm test` và `npx tsc --noEmit`**

- [ ] **Step 3: Mở `/rules` và `/login` trên trình duyệt nếu chạy được app**
