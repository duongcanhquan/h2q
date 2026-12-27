import assert from "node:assert/strict";
import { test } from "node:test";
import { groupPeople, isFixedPay, isKhoi, khoiLabel, resolveKhoi } from "./khoi.ts";

test("bốn khối hồ sơ có tên quản trị, kỹ thuật, văn phòng, công nhân", () => {
  assert.equal(khoiLabel("quan_tri"), "Khối quản trị");
  assert.equal(khoiLabel("ky_thuat"), "Khối kỹ thuật");
  assert.equal(khoiLabel("van_phong"), "Khối văn phòng");
  assert.equal(khoiLabel("cong_nhan"), "Khối công nhân");
  assert.equal(khoiLabel(""), "Chưa chọn khối");
  assert.equal(isKhoi("quan_tri"), true);
  assert.equal(isKhoi("van_phong"), true);
  assert.equal(isKhoi("ban_giam_doc"), false);
});

test("công nhân chưa gắn hồ sơ vào khối công nhân, người khác giữ khối đã chọn", () => {
  assert.equal(resolveKhoi({ khoi: "", kind: "nhan_cong", profileId: "" }), "cong_nhan");
  assert.equal(resolveKhoi({ khoi: "ky_thuat", kind: "ky_su", profileId: "p1" }), "ky_thuat");
  assert.equal(resolveKhoi({ khoi: "quan_tri", kind: "ky_su", profileId: "p2" }), "quan_tri");
  assert.equal(resolveKhoi({ khoi: "", kind: "ky_su", profileId: "p3" }), "");
});

test("khối quản trị là lương cố định, các khối khác vẫn tính chấm công", () => {
  assert.equal(isFixedPay("quan_tri"), true);
  assert.equal(isFixedPay("ky_thuat"), false);
  assert.equal(isFixedPay("van_phong"), false);
  assert.equal(isFixedPay("cong_nhan"), false);
});

test("danh sách xếp theo bốn khối, người chưa chọn nằm cuối", () => {
  const groups = groupPeople([
    { id: "1", name: "Bình", khoi: "van_phong", kind: "ky_su", profileId: "a" },
    { id: "2", name: "An", khoi: "quan_tri", kind: "ky_su", profileId: "b" },
    { id: "3", name: "Cường", khoi: "", kind: "nhan_cong", profileId: "" },
    { id: "4", name: "Dũng", khoi: "", kind: "ky_su", profileId: "c" },
    { id: "5", name: "Em", khoi: "ky_thuat", kind: "ky_su", profileId: "d" },
  ]);
  assert.deepEqual(groups.map((group) => group.label), [
    "Khối quản trị",
    "Khối kỹ thuật",
    "Khối văn phòng",
    "Khối công nhân",
    "Chưa chọn khối",
  ]);
  assert.deepEqual(groups[0]?.people.map((row) => row.name), ["An"]);
  assert.deepEqual(groups[1]?.people.map((row) => row.name), ["Em"]);
  assert.deepEqual(groups[2]?.people.map((row) => row.name), ["Bình"]);
  assert.deepEqual(groups[3]?.people.map((row) => row.name), ["Cường"]);
  assert.deepEqual(groups[4]?.people.map((row) => row.name), ["Dũng"]);
});
