import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assignmentsFromAssigned,
  dutySummary,
  filterPeople,
  mergeStaffRows,
  parseStaffInput,
  profilesWithoutWorker,
  projectChecks,
  roleFromProjectChecks,
  toggleDuty,
} from "./user-admin.ts";

const people = [
  { id: "1", full_name: "Nguyễn Văn A", email: "a@h2q.vn", phone: "0901", id_no: "001", role_title: "Kỹ sư", address: "Hà Nội" },
  { id: "2", full_name: "Trần Thị B", email: "", phone: "0902", id_no: "002", role_title: "Thợ", address: "Bắc Ninh" },
];

test("tìm người theo tên, email đăng nhập, điện thoại, CCCD hoặc vị trí", () => {
  assert.deepEqual(filterPeople(people, "  nguyễn  ").map((row) => row.id), ["1"]);
  assert.deepEqual(filterPeople(people, "nguyen").map((row) => row.id), ["1"]);
  assert.deepEqual(filterPeople(people, "tho").map((row) => row.id), ["2"]);
  assert.deepEqual(filterPeople(people, "A@H2Q").map((row) => row.id), ["1"]);
  assert.deepEqual(filterPeople(people, "B@H2Q").map((row) => row.id), []);
  assert.deepEqual(filterPeople(people, "0902").map((row) => row.id), ["2"]);
  assert.deepEqual(filterPeople(people, "001").map((row) => row.id), ["1"]);
  assert.deepEqual(filterPeople(people, "thợ").map((row) => row.id), ["2"]);
  assert.deepEqual(filterPeople(people, "").map((row) => row.id), ["1", "2"]);
  assert.deepEqual(filterPeople(people, "không có"), []);
});

test("thêm người chỉ bắt buộc họ tên, đăng nhập thì cần email và mật khẩu", () => {
  assert.equal(parseStaffInput({ full_name: "" }).error, "Nhập họ tên.");
  assert.deepEqual(parseStaffInput({ full_name: "Lan", phone: " 091 ", address: "HN", id_no: "123", role_title: "Kỹ sư" }), {
    full_name: "Lan",
    phone: "091",
    address: "HN",
    id_no: "123",
    role_title: "Kỹ sư",
    email: "",
    password: "",
    wantsLogin: false,
  });
  assert.equal(parseStaffInput({ full_name: "Lan", email: "lan@h2q.vn" }).error, "Có email thì nhập mật khẩu ít nhất 6 ký tự.");
  assert.equal(parseStaffInput({ full_name: "Lan", password: "123456" }).error, "Có mật khẩu thì nhập email hợp lệ.");
  assert.equal(parseStaffInput({ full_name: "Lan", email: "lan@h2q.vn", password: "123456" }).wantsLogin, true);
  assert.equal(parseStaffInput({ full_name: "Lan", email: "lan@h2q.vn" }, { passwordOptional: true }).wantsLogin, true);
});

test("danh sách gồm nhân sự chưa đăng nhập và tài khoản chưa gắn hồ sơ", () => {
  const rows = mergeStaffRows(
    [{ id: "w1", full_name: "Thợ A", phone: "090", role_title: "Thợ", profile_id: null }],
    [{ id: "p1", email: "gd@h2q.vn", full_name: "Giám đốc", app_role: "admin", can_quote: true, duties: [] }],
    [{ worker_id: "w1", id_no: "001", address: "HN" }],
    [],
  );
  assert.equal(rows.length, 2);
  assert.equal(rows.find((row) => row.worker_id === "w1")?.has_login, false);
  assert.equal(rows.find((row) => row.profile_id === "p1")?.full_name, "Giám đốc");
  assert.equal(rows.find((row) => row.worker_id === "w1")?.id_no, "001");
});

test("tóm tắt quyền: giám đốc, chưa giao, hoặc các ô đã tích", () => {
  assert.equal(dutySummary("superadmin", []), "Superadmin");
  assert.equal(dutySummary("admin", ["nhan_su"]), "Hồ sơ người");
  assert.equal(dutySummary("engineer", []), "Chưa giao quyền");
  assert.equal(dutySummary("engineer", ["thi_cong", "nhan_su"]), "Thi công hiện trường, Hồ sơ người");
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

test("chỉ tạo hồ sơ công cho tài khoản chưa gắn người", () => {
  const missing = profilesWithoutWorker(
    [
      { id: "p1", full_name: "An", email: "an@h2q.vn" },
      { id: "p2", full_name: "Bình", email: "binh@h2q.vn" },
    ],
    [{ profile_id: "p1" }, { profile_id: null }],
  );
  assert.deepEqual(missing.map((row) => row.id), ["p2"]);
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
