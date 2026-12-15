import assert from "node:assert/strict";
import { test } from "node:test";
import { allowsDuty, canOpenPath, cleanDuties, dutiesFromRole } from "./duties.ts";

test("quyền lấy từ ô được tích, admin có mọi ô", () => {
  assert.deepEqual(cleanDuties(["bao_gia", "bao_gia", "khac", "ke_toan"]), ["bao_gia", "ke_toan"]);
  assert.equal(allowsDuty("admin", [], "ke_toan"), true);
  assert.equal(allowsDuty("engineer", ["thi_cong"], "ke_toan"), false);
  assert.equal(allowsDuty("engineer", ["ke_toan"], "ke_toan"), true);
  assert.deepEqual(dutiesFromRole("approver", true), ["thi_cong", "kiem_soat", "quan_ly", "bao_gia"]);
  assert.deepEqual(dutiesFromRole("engineer", false), ["thi_cong"]);
});

test("mỗi cửa menu chỉ mở khi có đúng chức năng", () => {
  const field = ["thi_cong"];
  assert.equal(canOpenPath("engineer", field, "/dashboard"), true);
  assert.equal(canOpenPath("engineer", field, "/schedule"), true);
  assert.equal(canOpenPath("engineer", field, "/attendance"), true);
  assert.equal(canOpenPath("engineer", ["kiem_soat"], "/attendance"), true);
  assert.equal(canOpenPath("engineer", ["quan_ly"], "/attendance"), true);
  assert.equal(canOpenPath("engineer", ["kiem_soat"], "/approvals"), true);
  assert.equal(canOpenPath("engineer", ["kiem_soat"], "/control"), false);
  assert.equal(canOpenPath("engineer", ["nhan_su"], "/control"), true);
  assert.equal(canOpenPath("engineer", ["ke_toan"], "/payments"), true);
  assert.equal(canOpenPath("engineer", ["thi_cong"], "/payments"), false);
  assert.equal(canOpenPath("engineer", field, "/estimate"), false);
  assert.equal(canOpenPath("engineer", ["quan_ly"], "/estimate"), false);
  assert.equal(canOpenPath("admin", [], "/estimate"), true);
  assert.equal(canOpenPath("engineer", field, "/cash"), false);
  assert.equal(canOpenPath("engineer", field, "/users"), false);
  assert.equal(canOpenPath("engineer", ["quan_ly"], "/surveys"), true);
  assert.equal(canOpenPath("engineer", ["bao_gia"], "/manage"), false);
  assert.equal(canOpenPath("engineer", ["nhan_su"], "/users"), true);
  assert.equal(canOpenPath("engineer", ["nhan_su"], "/audit"), false);
  assert.equal(canOpenPath("admin", [], "/audit"), true);
  assert.equal(canOpenPath("admin", [], "/directory"), true);
  assert.equal(canOpenPath("engineer", ["quan_ly"], "/directory"), true);
  assert.equal(canOpenPath("engineer", ["thi_cong"], "/directory"), false);
  assert.equal(canOpenPath("engineer", ["quan_ly"], "/dashboard"), true);
  assert.equal(canOpenPath("engineer", ["quan_ly"], "/reports"), false);
  assert.equal(canOpenPath("admin", [], "/reports"), true);
  assert.equal(canOpenPath("engineer", ["quan_ly"], "/client-quote"), false);
  assert.equal(canOpenPath("admin", [], "/client-quote"), true);
  assert.equal(canOpenPath("admin", [], "/overview"), true);
  assert.equal(canOpenPath("engineer", ["quan_ly", "kiem_soat", "ke_toan"], "/overview"), true);
  assert.equal(canOpenPath("engineer", [], "/overview"), true);
  assert.equal(canOpenPath("engineer", [], "/guide"), true);
  assert.equal(canOpenPath("engineer", [], "/account"), true);
});
