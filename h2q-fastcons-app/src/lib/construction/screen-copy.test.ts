import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "../..");

function read(path: string) {
  return readFileSync(join(root, path), "utf8");
}

function walk(dir: string, acc: string[] = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, acc);
    else if (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) acc.push(path);
  }
  return acc;
}

test("màn hình không còn tiêu đề và mô tả lặp lại tên menu", () => {
  const shell = read("components/layout/AppShell.tsx");
  assert.equal(shell.includes("page-head__title"), false);
  assert.equal(shell.includes("page-head__desc"), false);

  const pages = walk(join(root, "app")).filter((path) => path.endsWith("page.tsx"));
  for (const path of pages) {
    const text = readFileSync(path, "utf8");
    assert.equal(text.includes("subtitle="), false, path);
  }

  const gate = read("components/manage/GateBoard.tsx");
  assert.equal(gate.includes("Giấy tờ ghi để theo dõi"), false);
  assert.equal(gate.includes("Thiếu giấy không chặn"), false);
});

test("thanh điện thoại có nút chấm công", () => {
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /PHONE_TABS[\s\S]*href: "\/attendance"/);
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /clockAction/);
  assert.equal(mine.includes("Tăng ca vào"), true);
  const month = read("components/manage/MonthClock.tsx");
  assert.match(month, /pack\?\.closed/);
  assert.match(month, /canVeto=\{Boolean\(pack\?\.canVeto\) && !pack\?\.closed\}/);
});

test("nhãn ô và đề mục dùng màu cam đậm", () => {
  const css = read("app/globals.css");
  assert.match(css, /\.field-label/);
  assert.match(css, /\.section-title/);
  assert.match(css, /#c2410c|#C2410C|#9a3412|#9A3412/);
});
