import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assignmentsFromAssigned,
  dutySummary,
  filterPeople,
  projectChecks,
  roleFromProjectChecks,
  toggleDuty,
} from "./user-admin.ts";

const people = [
  { id: "1", full_name: "Nguyễn Văn A", email: "a@h2q.vn" },
  { id: "2", full_name: "Trần Thị B", email: "b@h2q.vn" },
];

test("tìm người theo tên hoặc email, bỏ dấu cách thừa", () => {
  assert.deepEqual(filterPeople(people, "  nguyễn  ").map((row) => row.id), ["1"]);
  assert.deepEqual(filterPeople(people, "B@H2Q").map((row) => row.id), ["2"]);
  assert.deepEqual(filterPeople(people, "").map((row) => row.id), ["1", "2"]);
  assert.deepEqual(filterPeople(people, "không có"), []);
});

test("tóm tắt quyền: giám đốc, chưa giao, hoặc các ô đã tích", () => {
  assert.equal(dutySummary("admin", []), "Giám đốc");
  assert.equal(dutySummary("engineer", []), "Chưa giao quyền");
  assert.equal(dutySummary("engineer", ["thi_cong", "nhan_su"]), "Thi công hiện trường, Nhân sự");
});

test("tích hoặc bỏ một chức năng, không nhân đôi", () => {
  assert.deepEqual(toggleDuty(["thi_cong"], "nhan_su", true), ["thi_cong", "nhan_su"]);
  assert.deepEqual(toggleDuty(["thi_cong", "nhan_su"], "thi_cong", false), ["nhan_su"]);
  assert.deepEqual(toggleDuty(["thi_cong"], "thi_cong", true), ["thi_cong"]);
});

test("checkbox công trình giữ đúng bốn mức cũ", () => {
  assert.deepEqual(projectChecks(""), { enter: false, field: false, books: false });
  assert.deepEqual(projectChecks("engineer"), { enter: true, field: false, books: false });
  assert.deepEqual(projectChecks("approver"), { enter: true, field: true, books: false });
  assert.deepEqual(projectChecks("admin"), { enter: true, field: false, books: true });
  assert.equal(roleFromProjectChecks({ enter: false, field: true, books: true }), "");
  assert.equal(roleFromProjectChecks({ enter: true, field: false, books: false }), "engineer");
  assert.equal(roleFromProjectChecks({ enter: true, field: true, books: false }), "approver");
  assert.equal(roleFromProjectChecks({ enter: true, field: false, books: true }), "admin");
  assert.equal(roleFromProjectChecks({ enter: true, field: true, books: true }), "admin");
});

test("chỉ gửi công trình đã được vào", () => {
  assert.deepEqual(
    assignmentsFromAssigned({ p1: "engineer", p2: "", p3: "admin" }),
    [
      { project_id: "p1", member_role: "engineer" },
      { project_id: "p3", member_role: "admin" },
    ],
  );
});
