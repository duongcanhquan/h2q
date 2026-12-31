import assert from "node:assert/strict";
import { test } from "node:test";
import { GPS_FAILS, GEO_STUCK, backupLeaveClaim, clockAccuracyOk, geoDeadline, mergeLeaveReport, todayBackup, clockFailClaim, clockFixOf, gpsFailHelp, gpsFailLabel, gpsFailOf, isGpsFail, takeClockFix } from "./clock-gate.ts";

test("chỉ nhận tọa độ hợp lệ, giá trị trống không bị đổi thành 0", () => {
  assert.deepEqual(clockFixOf({ lat: 10.8, lng: 106.7, accuracy: 15 }), { lat: 10.8, lng: 106.7, accuracy: 15 });
  assert.deepEqual(clockFixOf({ lat: 10.8, lng: 106.7 }), { lat: 10.8, lng: 106.7, accuracy: null });
  for (const body of [null, {}, { lat: null, lng: null, accuracy: null }, { lat: "", lng: "" }, { lat: 10, lng: null }, { lat: 0, lng: 0 }, { lat: 91, lng: 106 }, { lat: 10, lng: 181 }, { lat: "x", lng: 106 }, { lat: false, lng: 106 }]) {
    assert.equal(clockFixOf(body), null, JSON.stringify(body));
  }
});

test("lấy được lần đầu thì không thử lại", async () => {
  const calls: boolean[] = [];
  const got = await takeClockFix(async (precise) => {
    calls.push(precise);
    return { ok: true, lat: 10, lng: 106, accuracy: 9 };
  });
  assert.deepEqual(calls, [true]);
  assert.deepEqual(got, { ok: true, lat: 10, lng: 106, accuracy: 9 });
});

test("hết giờ hoặc không bắt được sóng thì thử thêm một lần", async () => {
  for (const code of [2, 3]) {
    const calls: boolean[] = [];
    const got = await takeClockFix(async (precise) => {
      calls.push(precise);
      return precise ? { ok: false, code } : { ok: true, lat: 11, lng: 107, accuracy: 80 };
    });
    assert.deepEqual(calls, [true, false]);
    assert.equal(got.ok, true);
  }
});

test("sai số 50000 m là vị trí theo mạng, không dùng để chấm công", () => {
  assert.equal(clockAccuracyOk(12), true);
  assert.equal(clockAccuracyOk(350), true);
  assert.equal(clockAccuracyOk(2000), true);
  assert.equal(clockAccuracyOk(2001), false);
  assert.equal(clockAccuracyOk(50000), false);
  assert.equal(clockAccuracyOk(null), false);
  assert.equal(clockAccuracyOk(0), false);
});

test("lần đọc đầu sai số 50000 thì đọc lại GPS, lấy được điểm chính xác thì dùng", async () => {
  const calls: boolean[] = [];
  const got = await takeClockFix(async (precise) => {
    calls.push(precise);
    if (calls.length === 1) return { ok: true, lat: 21.02, lng: 105.85, accuracy: 50000 };
    return { ok: true, lat: 21.0079, lng: 105.6285, accuracy: 18 };
  });
  assert.deepEqual(calls, [true, true]);
  assert.deepEqual(got, { ok: true, lat: 21.0079, lng: 105.6285, accuracy: 18 });
});

test("đọc lại vẫn sai số lớn thì chặn, không ghi điểm lệch", async () => {
  const calls: boolean[] = [];
  const got = await takeClockFix(async (precise) => {
    calls.push(precise);
    return { ok: true, lat: 21.02, lng: 105.85, accuracy: 50000 };
  });
  assert.deepEqual(calls, [true, true]);
  assert.deepEqual(got, { ok: false, reason: "sai_so" });
  assert.match(gpsFailLabel("sai_so"), /sai số/i);
  assert.match(gpsFailHelp("sai_so", true).steps.join(" "), /Wi-Fi|vị trí chính xác/i);
});

test("thất bại trả về đúng lý do", async () => {
  let calls = 0;
  assert.deepEqual(await takeClockFix(async () => { calls += 1; return { ok: false, code: 1 }; }), { ok: false, reason: "tu_choi" });
  assert.equal(calls, 1);
  assert.deepEqual(await takeClockFix(async () => ({ ok: false, code: 3 })), { ok: false, reason: "het_gio" });
  assert.deepEqual(await takeClockFix(async () => ({ ok: false, code: 2 })), { ok: false, reason: "khong_bat" });
  assert.deepEqual(await takeClockFix(async () => ({ ok: true, lat: 0, lng: 0, accuracy: 5 })), { ok: false, reason: "khong_bat" });
  assert.equal(gpsFailOf(1), "tu_choi");
});

test("mỗi lý do có tên cho người xem và cách xử lý cho nhân viên", () => {
  assert.equal(GPS_FAILS.length, 6);
  for (const reason of GPS_FAILS) {
    assert.equal(isGpsFail(reason), true);
    assert.ok(gpsFailLabel(reason).length > 5, reason);
    assert.ok(gpsFailHelp(reason, true).steps.length >= 2, reason);
    assert.ok(gpsFailHelp(reason, false).steps.length >= 2, reason);
  }
  assert.equal(isGpsFail("khac"), false);
  assert.match(gpsFailHelp("tu_choi", true).steps.join(" "), /iPhone[\s\S]*Android/);
});

test("yêu cầu thay cho lần chấm lỗi vị trí điền sẵn lý do và giờ", () => {
  const vao = clockFailClaim({ kind: "vao", at: "07:28", reason: "het_gio" });
  assert.equal(vao.from, "07:28");
  assert.equal(vao.to, "");
  assert.match(vao.note, /Vào ca lúc 07:28/);
  assert.ok(vao.note.includes(gpsFailLabel("het_gio")));
  const tan = clockFailClaim({ kind: "tan", at: "17:02", reason: "tu_choi", started: "07:30" });
  assert.equal(tan.from, "07:30");
  assert.equal(tan.to, "17:02");
  assert.match(tan.note, /Tan ca lúc 17:02/);
});

test("đã gửi chấm bù buổi sáng thì buổi chiều báo được giờ tan ca", () => {
  const base = { work_date: "2026-12-29", kind: "sua_ngay", status: "cho", time_from: "07:30", time_to: null };
  const rows = [base, { ...base, status: "khong", time_from: "06:00" }, { ...base, kind: "lam_them", time_to: "19:00" }, { ...base, work_date: "2026-12-28", time_to: "17:00" }];
  assert.deepEqual(todayBackup(rows, "2026-12-29", []), { from: "07:30", to: "", approved: false });
  assert.equal(todayBackup(rows, "2026-12-29", ["vao"]), null);
  assert.equal(todayBackup([{ ...base, time_from: null }], "2026-12-29", []), null);
  assert.deepEqual(todayBackup([...rows, { ...base, status: "nhan", time_from: "07:35", time_to: "17:05:00" }], "2026-12-29", []), { from: "07:35", to: "17:05", approved: true });
  const out = backupLeaveClaim("07:30", "17:05");
  assert.equal(out.from, "07:30");
  assert.equal(out.to, "17:05");
  assert.match(out.note, /17:05/);
});

test("máy không trả lời thì vẫn báo hết giờ để nhân viên làm tiếp", async () => {
  const never = new Promise<{ ok: false; code: number }>(() => undefined);
  assert.deepEqual(await geoDeadline(never, 5), { ok: false, code: GEO_STUCK });
  assert.deepEqual(await takeClockFix(() => geoDeadline(never, Promise.resolve(5))), { ok: false, reason: "het_gio" });
  const ok = { ok: true as const, lat: 10, lng: 106, accuracy: 5 };
  assert.deepEqual(await geoDeadline(Promise.resolve(ok), 1000), ok);
});

test("báo giờ tan ca được ghi tiếp vào yêu cầu buổi sáng đang chờ", () => {
  const open = { time_from: "07:30", note: "Sáng lỗi.", photo_1: "a", photo_2: null };
  assert.deepEqual(mergeLeaveReport(open, { to: "17:00", note: "Về.", photos: ["b"] }), { time_to: "17:00", note: "Sáng lỗi. Về.", photo_1: "a", photo_2: "b" });
  assert.deepEqual(mergeLeaveReport({ ...open, photo_2: "x" }, { to: "17:00", note: "Về.", photos: ["b", "c"] }), { time_to: "17:00", note: "Sáng lỗi. Về.", photo_1: "a", photo_2: "b" });
  assert.match(gpsFailHelp("tu_choi", true).steps.join(" "), /cài ra màn hình chính/);
  assert.equal(mergeLeaveReport(open, { to: "07:00", note: "Về.", photos: [] }), null);
  assert.deepEqual(mergeLeaveReport({ ...open, photo_1: null }, { to: "17:00", note: "Về.", photos: [] }), { time_to: "17:00", note: "Sáng lỗi. Về.", photo_1: null, photo_2: null });
});
