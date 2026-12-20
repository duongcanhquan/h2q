import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { artForTab } from "./art.ts";
import { MEIKO_SECTIONS, MISSING_DOCS, RULE_TABS } from "./meiko.ts";
import { filesForTab, RULE_FILES } from "./files.ts";
import { isPublicPath } from "./public-path.ts";
import { searchRules } from "./search.ts";
import { tocForTab } from "./toc.ts";

function blob() {
  return MEIKO_SECTIONS.map((section) =>
    `${section.doc} ${section.title} ${section.items.map((item) => `${item.title} ${item.body}`).join(" ")}`,
  ).join(" ");
}

test("nội quy SS đủ mục đích, loại nhà thầu, chương III IV V", () => {
  const text = blob();
  assert.match(text, /Nâng cao ý thức tuân thủ quy định An toàn vệ sinh lao động/);
  assert.match(text, /Nhà thầu thi công các công trình xây dựng/);
  assert.match(text, /Nhà thầu bếp ăn, canteen/);
  assert.match(text, /Nhà thầu xử lý chất thải/);
  assert.match(text, /2 thẻ vàng = 1 thẻ đỏ/);
  assert.match(text, /2 thẻ xanh = 1 thẻ vàng/);
  assert.match(text, /Phòng an toàn CSR/);
  assert.ok(MEIKO_SECTIONS.some((section) => section.tab === "noi-quy" && section.id === "ss-the"));
  assert.ok(MEIKO_SECTIONS.some((section) => section.tab === "noi-quy" && section.id === "ss-rieng"));
});

test("Z0810 đủ email hành chính, mẫu thẻ, lưu 6 tháng", () => {
  const text = blob();
  assert.match(text, /hanhchinh@meiko-elec\.com/);
  assert.match(text, /Z0810-01/);
  assert.match(text, /Z0810-04/);
  assert.match(text, /6 tháng/);
  assert.match(text, /GUEST CARD/);
});

test("Z2703 đủ che chắn, báo sự cố, bảng lưu hồ sơ", () => {
  const text = blob();
  assert.match(text, /tấm nhựa cam/);
  assert.match(text, /Quản lý nhà thầu tại hiện trường/);
  assert.match(text, /Z2703-19/);
  assert.match(text, /TLĐK 01/);
  assert.match(text, /0904882045/);
});

test("Z2701, Z1801, TLĐK 05 đủ hạn nộp, lưu hồ sơ, lưới 6 m", () => {
  const text = blob();
  assert.match(text, /16:00/);
  assert.match(text, /Z2701-02/);
  assert.match(text, /5 năm/);
  assert.match(text, /Z1801-04/);
  assert.match(text, /3 năm/);
  assert.match(text, /lưới an toàn/);
});

test("mỗi tab có file gốc để tải và mục lục đề mục", () => {
  assert.equal(RULE_FILES.length >= 8, true);
  for (const tab of RULE_TABS) {
    const files = filesForTab(tab.id);
    assert.equal(files.length >= 1, true, tab.id);
    const toc = tocForTab(tab.id);
    assert.equal(toc.length >= 2, true, tab.id);
    for (const item of toc) {
      assert.equal(item.id.length > 0, true);
      assert.equal(item.title.length > 0, true);
    }
  }
  assert.equal(isPublicPath("/rules-files/Z2701.pdf"), true);
  assert.equal(isPublicPath("/rules-art/the-nt1.webp"), true);
});

test("tìm kiếm không cắt còn 40 kết quả khi nhiều mục khớp", () => {
  const hits = searchRules("an toàn");
  assert.equal(hits.length > 40, true);
  const mail = searchRules("hanhchinh@meiko-elec.com");
  assert.ok(mail.some((hit) => hit.tab === "vao"));
});

test("mỗi mục quy định có hình minh họa và file ảnh tồn tại", () => {
  for (const tab of RULE_TABS) {
    const rows = artForTab(tab.id);
    assert.equal(rows.length >= 1, true, tab.id);
    for (const row of rows) {
      assert.match(row.src, /^\/rules-art\/.+\.webp$/);
      assert.equal(row.caption.length > 0, true, row.src);
      assert.equal(existsSync(join(process.cwd(), "public", row.src)), true, row.src);
    }
  }
});

test("tài liệu dẫn chiếu chưa có file được liệt kê đủ mã chính", () => {
  const codes = MISSING_DOCS.map((row) => row.code);
  for (const code of ["Z4517", "Z2702", "Z0804", "Z1802", "Z4501", "Z0806", "Z4506", "X0102"]) {
    assert.equal(codes.includes(code), true, code);
  }
});
