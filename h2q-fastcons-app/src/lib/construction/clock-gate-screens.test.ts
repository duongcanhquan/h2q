import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { claimPhotoDay } from "./claim-photo.ts";
import { claimStampOf, editedOnlyStamps, staffMonthSummary } from "./month-staff.ts";

const root = join(import.meta.dirname, "../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("yêu cầu sửa đổi gửi kèm ảnh được cả hôm nay, làm thêm chỉ ngày cũ", () => {
  assert.equal(claimPhotoDay("sua_ngay", "2026-12-29", "2026-12-29"), true);
  assert.equal(claimPhotoDay("sua_ngay", "2026-12-28", "2026-12-29"), true);
  assert.equal(claimPhotoDay("sua_ngay", "2026-12-30", "2026-12-29"), false);
  assert.equal(claimPhotoDay("lam_them", "2026-12-29", "2026-12-29"), false);
  assert.equal(claimPhotoDay("lam_them", "2026-12-28", "2026-12-29"), true);
  assert.match(read("app/api/attendance/claims/route.ts"), /claimPhotoDay\(kind, workDate, today\)/);
  assert.match(read("components/manage/MineClock.tsx"), /claimPhotoDay\(/);
});

test("ngày được duyệt bù công mà không có lần tự chấm vẫn hiện", () => {
  const base = { worker_id: "a", source: "tu_cham", admin_edit: true, shift_kind: "ca" };
  const rows = [
    { ...base, id: "1", work_date: "2026-12-28" },
    { ...base, id: "2", work_date: "2026-12-27" },
    { ...base, id: "3", work_date: "2026-12-28" },
    { ...base, id: "4", work_date: "2026-12-26", admin_edit: false },
    { ...base, id: "5", work_date: "2026-12-25", source: "ky_su" },
    { ...base, id: "6", work_date: "2026-12-24", shift_kind: "tang_ca" },
  ];
  const kept = editedOnlyStamps(rows, (row) => `${row.worker_id}|${row.work_date}`, new Set(["a|2026-12-27"]));
  assert.deepEqual(kept.map((row) => row.id), ["1"]);
  assert.match(read("app/api/attendance/mine/route.ts"), /editedOnlyStamps\(/);
  assert.match(read("app/api/attendance/month/route.ts"), /editedOnlyStamps\(/);
});

test("máy chủ chặn lần chấm thiếu vị trí trước khi ghi và lưu lý do", () => {
  const api = read("app/api/attendance/mine/route.ts");
  const check = api.indexOf("clockFixOf(");
  const insert = api.indexOf('from("staff_punches").insert(');
  assert.ok(check > 0 && check < insert);
  // Ghi thường, không upsert: nhân viên tự ghi lỗi của mình mà không cần quyền đọc.
  assert.match(api, /from\("staff_gps_fails"\)\.insert\(/);
  assert.match(api, /from\("staff_punches"\)\.delete\(/);
});

test("màn chấm chỉ dùng vị trí mới, cho thử lại và gửi yêu cầu", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.doesNotMatch(mine, /\?\? fix\?\./);
  assert.match(mine, /"Thử lại"/);
  assert.match(mine, /gpsFailHelp\(/);
  assert.match(mine, /clockFailClaim\(/);
  assert.match(mine, /Gửi yêu cầu chấm bù/);
  assert.doesNotMatch(read("hooks/useGeolocation.ts"), /!phoneScreen\(\)/);
});

test("màn chấm chỉ xin vị trí lần đầu, các lần sau không bảo bật định vị", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /Cho phép vị trí/);
  assert.match(mine, /geoQuietReady\(/);
  assert.match(mine, /gpsFailHelp\([^)]*geoReady/);
  assert.equal(mine.includes("Máy hỏi thì bấm Cho phép."), false);
  assert.match(read("hooks/useGeolocation.ts"), /geoQuietReady\(/);
  assert.match(read("lib/geo/clock-geo.ts"), /export async function geoQuietReady/);
});

test("mở lại sau đăng nhập thì tự lấy vị trí nếu máy đã cho phép", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /geoRemembered\([\s\S]*void warmClock\(\)/);
  assert.match(mine, /if \(ok && !remembered\) void warmClock\(\)/);
  assert.match(mine, /async function warmClock/);
  assert.match(mine, /const fresh = await captureClock\(\)/);
  assert.match(mine, /lat: fresh\.lat,/);
});

test("nút cho phép vị trí chỉ hiện khi máy chưa có phép", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /geoRemembered\(/);
  assert.match(mine, /geoChecked/);
  assert.match(mine, /geoChecked && !geoReady/);
  assert.equal(mine.includes("{!geoReady ? ("), false);
});

test("chấm vào ca hoặc tan ca thành công thì phát câu cảm ơn", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /armClockAudio\(/);
  assert.match(mine, /playClockThanks\(/);
  assert.match(mine, /if \(!response\.ok\)[\s\S]*playClockThanks\(kind/);
  assert.equal(read("components/manage/TimeBoard.tsx").includes("playClockThanks"), false);
});

test("tổng kết tháng hiện lỗi vị trí cho superadmin", () => {
  const api = read("app/api/attendance/month/route.ts");
  assert.match(api, /seeGps[\s\S]*staff_gps_fails/);
  assert.match(read("components/manage/MonthClock.tsx"), /Lỗi vị trí khi chấm/);
});

test("file SQL lỗi vị trí chỉ cho admin đọc và có bản dán", () => {
  const dir = join(import.meta.dirname, "../../../supabase/migrations");
  const text = readFileSync(join(dir, "20261229120000_gps_fail.sql"), "utf8");
  const run = readFileSync(join(dir, "20261229121000_run_gps_fail.sql"), "utf8");
  assert.match(text, /alter table public\.staff_gps_fails enable row level security/);
  assert.match(text, /for select to authenticated\s+using \(public\.is_admin\(\)\)/);
  assert.match(text, /grant select, insert on public\.staff_gps_fails to authenticated/);
  assert.match(text, /for insert to authenticated\s+with check[\s\S]*workers\.profile_id = \(select auth\.uid\(\)\)/);
  assert.match(text, /'tu_choi', 'het_gio', 'khong_bat', 'khong_ho_tro', 'khong_gui'/);
  assert.equal(run.slice(run.indexOf("create table")), text.slice(text.indexOf("create table")));
  assert.match(readFileSync(join(import.meta.dirname, "../../../../docs/HE_THONG.md"), "utf8"), /20261229121000_run_gps_fail\.sql/);
});

test("giờ của yêu cầu sửa đổi không bị cộng vào làm thêm", () => {
  const [row] = staffMonthSummary({
    people: [{ id: "a", name: "An", khoi: "ky_thuat" }],
    days: [],
    claims: [
      { workerId: "a", kind: "sua_ngay", status: "nhan", hours: 9.5 },
      { workerId: "a", kind: "sua_ngay", status: "cho", hours: 9 },
      { workerId: "a", kind: "lam_them", status: "nhan", hours: 2 },
      { workerId: "a", kind: "lam_them", status: "cho", hours: 1 },
    ],
  });
  assert.equal(row.otHours, 2);
  assert.equal(row.pendingHours, 1);
  for (const path of ["app/api/attendance/month/route.ts", "app/api/attendance/month/xlsx/route.ts"]) {
    assert.match(read(path), /claims: claimRows\.map\(\(row\) => \(\{ workerId: row\.worker_id, kind: row\.kind,/);
  }
});

test("người duyệt công được giao quyền ghi được ngày bù, và không báo nhận khi chưa ghi", () => {
  const api = read("app/api/attendance/claims/route.ts");
  assert.match(api, /const dayDb = reviewWriter\(gate\.supabase\)/);
  assert.match(api, /dayDb\.from\("attendance"\)\.update\(dayPatch\)\.eq\("id", [^\n]+\)\.select\("id"\)/);
  assert.match(api, /dayDb\.from\("attendance"\)\.insert\(/);
  assert.ok(api.indexOf("canReviewAttendance(access.role") < api.indexOf("reviewWriter(gate.supabase)"));
  assert.match(api, /hours: kind === "lam_them" \? claimHours\(timeFrom, timeTo\) : 0/);
});

test("mở ngày hôm nay trong tháng không bị kẹt ở chế độ chấm bù", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /const fromFail = pane === "cham" && Boolean\(pickedDay\)/);
  assert.match(mine, /setPendingKind\(""\);\s*setGpsFail\(null\);/);
  assert.match(mine, /Báo giờ tan ca/);
});

test("ảnh minh chứng được nén trước khi gửi", () => {
  assert.match(read("components/manage/MineClock.tsx"), /data\.append\("file", await compressImageFile\(file\)\)/);
});

test("duyệt sửa công chọn đúng dòng tự chấm khi trong ngày có nhiều dòng", () => {
  const manual = { id: "m", source: "ky_su", admin_edit: false };
  const own = { id: "o", source: "tu_cham", admin_edit: false };
  const edited = { id: "e", source: "tu_cham", admin_edit: true };
  assert.equal(claimStampOf([manual, own])?.id, "o");
  assert.equal(claimStampOf([manual, own, edited])?.id, "e");
  assert.equal(claimStampOf([manual])?.id, "m");
  assert.equal(claimStampOf([]), null);
  const api = read("app/api/attendance/month/route.ts");
  assert.match(api, /const dayDb = reviewWriter\(gate\.supabase\)/);
});
