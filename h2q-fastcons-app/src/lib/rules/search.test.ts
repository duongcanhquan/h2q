import assert from "node:assert/strict";
import { test } from "node:test";
import { DISASTERS, GROUPS, VIOLATIONS } from "./catalog.ts";
import { MEIKO_SECTIONS } from "./meiko.ts";
import { isPublicPath } from "./public-path.ts";
import { searchJumpId, searchRules } from "./search.ts";
import { canOpenPath } from "../construction/duties.ts";

test("danh mục đủ 264 lỗi, 16 nhóm, 15 thảm họa", () => {
  assert.equal(VIOLATIONS.length, 264);
  assert.equal(GROUPS.length, 16);
  assert.equal(DISASTERS.length, 15);
  assert.equal(VIOLATIONS[0]?.stt, 1);
  assert.equal(VIOLATIONS[263]?.stt, 264);
  assert.equal(VIOLATIONS.filter((row) => row.points === 15).length, 12);
});

test("tìm dây an toàn, số lỗi 60 và mã Z2701", () => {
  const harness = searchRules("dây an toàn");
  assert.ok(harness.some((hit) => hit.tab === "loi" && hit.id === "loi-60" && hit.detail.includes("dây an toàn")));
  const sixty = searchRules("60");
  assert.ok(sixty.some((hit) => hit.tab === "loi" && hit.id === "loi-60"));
  const named = searchRules("lỗi 60");
  assert.ok(named.some((hit) => hit.tab === "loi" && hit.id === "loi-60"));
  assert.equal(named.find((hit) => hit.id === "loi-60")?.title.includes("Lỗi 60"), true);
  assert.equal(searchRules("loi").some((hit) => hit.id === "loi-1"), false);
  assert.deepEqual(sixty.filter((hit) => hit.id.startsWith("loi-")).map((hit) => hit.id), ["loi-60"]);
  assert.equal(searchRules("1").some((hit) => hit.id === "loi-10"), false);
  assert.deepEqual(searchRules("nhóm 1").filter((hit) => hit.id.startsWith("nhom-")).map((hit) => hit.id), ["nhom-1"]);
  const fire = searchRules("Z2701");
  assert.ok(fire.some((hit) => hit.tab === "lua"));
});

test("Z2703 đủ 22 bước trên tab vào nhà máy", () => {
  const section = MEIKO_SECTIONS.find((row) => row.id === "z2703-buoc");
  assert.equal(section?.tab, "vao");
  assert.equal(section?.items.length, 22);
  assert.equal(section?.items[0]?.title.startsWith("1."), true);
  assert.equal(section?.items[21]?.title.startsWith("22."), true);
  const last = searchRules("làm thủ tục thanh toán");
  assert.ok(last.some((hit) => hit.tab === "vao" && hit.id === "meiko-z2703-buoc-b22"));
});

test("bấm kết quả tìm tab thì nhảy về đầu mục, file thì nhảy về chỗ tải", () => {
  const tabHit = searchRules("Vào nhà máy").find((hit) => hit.id === "tab-vao");
  assert.ok(tabHit);
  assert.equal(searchJumpId(tabHit!), "tab-vao");
  const fileHit = searchRules("Z0810").find((hit) => hit.id.startsWith("file-"));
  assert.ok(fileHit);
  assert.equal(searchJumpId(fileHit!), "tai-file");
  const loi = searchRules("dây an toàn").find((hit) => hit.id === "loi-60");
  assert.ok(loi);
  assert.equal(searchJumpId(loi!), "loi-60");
  assert.equal(loi!.detail.includes("dây an toàn"), true);
});

test("trang công khai không chờ xác thực phiên", async () => {
  const { readFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const proxy = readFileSync(join(import.meta.dirname, "../../proxy.ts"), "utf8");
  assert.match(proxy, /if \(pathname\.startsWith\("\/api\/"\)\) return response;\s*if \(isPublic\) return response;/);
});

test("trang quy định mở khi chưa đăng nhập và mọi ô quyền", () => {
  assert.equal(isPublicPath("/rules"), true);
  assert.equal(isPublicPath("/rules?tab=the"), true);
  assert.equal(isPublicPath("/login"), true);
  assert.equal(isPublicPath("/day"), false);
  assert.equal(canOpenPath("engineer", [], "/rules"), true);
  assert.equal(canOpenPath("engineer", ["ke_toan"], "/rules"), true);
  assert.equal(canOpenPath("engineer", ["thi_cong"], "/rules"), true);
});
