import { shouldRetryCoarse, type ClockFix, type ClockRead } from "./clock-geo.ts";

export const GPS_FAILS = ["tu_choi", "het_gio", "khong_bat", "sai_so", "khong_ho_tro", "khong_gui"] as const;

// Sai số trên mức này thường là vị trí theo mạng hoặc IP, lệch hàng chục km dù người đứng tại nhà máy.
export const CLOCK_MAX_ACCURACY_M = 2000;

export function clockAccuracyOk(accuracy: number | null | undefined) {
  return typeof accuracy === "number" && Number.isFinite(accuracy) && accuracy > 0 && accuracy <= CLOCK_MAX_ACCURACY_M;
}
export type GpsFail = (typeof GPS_FAILS)[number];
export type ClockTake = ({ ok: true } & ClockFix) | { ok: false; reason: GpsFail };

const LABELS: Record<GpsFail, string> = {
  tu_choi: "Chưa cho phép dùng vị trí hoặc đang tắt định vị",
  het_gio: "Chờ quá lâu mà chưa bắt được vị trí",
  khong_bat: "Máy không xác định được vị trí",
  sai_so: "Vị trí sai số quá lớn, máy đang ước lượng theo mạng",
  khong_ho_tro: "Trình duyệt không hỗ trợ vị trí",
  khong_gui: "Không gửi kèm vị trí, có thể đang dùng bản cũ",
};

export function isGpsFail(value: unknown): value is GpsFail {
  return typeof value === "string" && (GPS_FAILS as readonly string[]).includes(value);
}

export function gpsFailOf(code: number): GpsFail {
  if (code === 1) return "tu_choi";
  if (code === 3) return "het_gio";
  return "khong_bat";
}

export function gpsFailLabel(reason: string) {
  return isGpsFail(reason) ? LABELS[reason] : LABELS.khong_gui;
}

function num(value: unknown) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || !value.trim()) return null;
  const next = Number(value);
  return Number.isFinite(next) ? next : null;
}

export function clockFixOf(body: Record<string, unknown> | null | undefined) {
  const lat = num(body?.lat);
  const lng = num(body?.lng);
  if (lat == null || lng == null) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { lat, lng, accuracy: num(body?.accuracy) };
}

export async function takeClockFix(read: (precise: boolean) => Promise<ClockRead>): Promise<ClockTake> {
  let got = await read(true);
  if (!got.ok && shouldRetryCoarse(got.code)) {
    const again = await read(false);
    if (again.ok || again.code === 1) got = again;
  }
  // Lần đầu có thể là điểm mạng sai số hàng chục km. Đọc lại GPS một lần trước khi chặn.
  if (got.ok && clockFixOf(got) && !clockAccuracyOk(got.accuracy)) {
    const again = await read(true);
    if (again.ok) got = again;
  }
  if (!got.ok) return { ok: false, reason: got.code === GEO_STUCK ? "het_gio" : gpsFailOf(got.code) };
  if (!clockFixOf(got)) return { ok: false, reason: "khong_bat" };
  if (!clockAccuracyOk(got.accuracy)) return { ok: false, reason: "sai_so" };
  return { ok: true, lat: got.lat, lng: got.lng, accuracy: got.accuracy };
}

export function gpsFailHelp(reason: GpsFail, phone: boolean): { title: string; steps: string[] } {
  const title = `${LABELS[reason]}.`;
  const browser = "Đang mở trong Zalo hoặc Facebook thì chuyển sang Chrome hay Safari.";
  const retry = "Xong bấm Thử lại.";
  if (reason === "khong_ho_tro") {
    return { title, steps: [phone ? "Mở trang chấm công bằng Chrome hoặc Safari." : "Mở trang chấm công bằng Chrome hoặc Edge bản mới.", retry] };
  }
  if (reason === "khong_gui") {
    return { title, steps: ["Đóng hẳn trang chấm công rồi mở lại.", "Bấm chấm công lần nữa."] };
  }
  if (!phone) {
    return {
      title,
      steps: [
        "Bật Vị trí trong cài đặt của máy tính.",
        "Bấm biểu tượng cạnh địa chỉ web, chọn Cho phép Vị trí. Nếu đã cài ứng dụng thì mở menu ⋯ của cửa sổ, vào cài đặt ứng dụng.",
        "Nếu vẫn lỗi, hãy chấm bằng điện thoại.",
      ],
    };
  }
  if (reason === "sai_so") {
    return {
      title,
      steps: [
        "Bật vị trí chính xác cho trình duyệt. iPhone: Cài đặt → Quyền riêng tư → Dịch vụ định vị. Android: bật Vị trí và Google 位置情報の精度.",
        "Bật Wi-Fi, tắt VPN và chế độ tiết kiệm pin, ra gần cửa sổ rồi bấm Thử lại.",
        browser,
      ],
    };
  }
  if (reason === "tu_choi") {
    return {
      title,
      steps: [
        "iPhone: Cài đặt → Quyền riêng tư & Bảo mật → Dịch vụ định vị, bật lên và cho phép trình duyệt.",
        "Android: kéo màn hình xuống bật Vị trí. Mở Chrome, bấm biểu tượng cạnh địa chỉ web → Quyền → cho phép Vị trí. Nếu đã cài ra màn hình chính: Cài đặt máy → Ứng dụng → H2Q Cons → Quyền → Vị trí.",
        browser,
      ],
    };
  }
  return {
    title,
    steps: [
      "Kiểm tra đã bật định vị (GPS) và có mạng.",
      "Ra chỗ thoáng hoặc gần cửa sổ, tránh tầng hầm và giữa xưởng kín.",
      browser,
    ],
  };
}

export function clockFailClaim(input: { kind: string; at: string; reason: GpsFail; started?: string }) {
  const leaving = input.kind === "tan";
  return {
    note: `${leaving ? "Tan ca" : "Vào ca"} lúc ${input.at} không chấm được vì thiếu vị trí. ${gpsFailLabel(input.reason)}.`,
    from: leaving ? input.started || "" : input.at,
    to: leaving ? input.at : "",
  };
}

// Một số trình duyệt nhúng không bao giờ gọi lại. Hết hạn chờ thì coi như hết giờ.
export const GEO_STUCK = 0;

export function geoDeadline(read: Promise<ClockRead>, ms: number | Promise<number>): Promise<ClockRead> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let settled = false;
  const late = new Promise<ClockRead>((resolve) => {
    void Promise.resolve(ms).then((wait) => {
      if (!settled) timer = setTimeout(() => resolve({ ok: false, code: GEO_STUCK }), wait);
    });
  });
  return Promise.race([read, late]).finally(() => {
    settled = true;
    clearTimeout(timer);
  });
}

type BackupClaim = { work_date: string; kind: string; status: string; time_from?: string | null; time_to?: string | null };

// Hôm nay chưa có lần tự chấm nhưng đã gửi yêu cầu bù công.
export function todayBackup(claims: BackupClaim[], today: string, done: readonly string[]) {
  if (done.includes("vao")) return null;
  const rows = claims
    .filter((row) => row.kind === "sua_ngay" && String(row.work_date).slice(0, 10) === today && (row.status === "cho" || row.status === "nhan") && row.time_from)
    .map((row) => ({ from: String(row.time_from).slice(0, 5), to: String(row.time_to || "").slice(0, 5), approved: row.status === "nhan" }));
  if (!rows.length) return null;
  const pick = (list: typeof rows) => [...list].sort((a, b) => b.to.localeCompare(a.to) || a.from.localeCompare(b.from))[0];
  const approved = rows.filter((row) => row.approved);
  return pick(approved.length ? approved : rows);
}

export function backupLeaveClaim(from: string, at: string) {
  return { note: `Báo giờ tan ca ${at}. Đã báo giờ vào ${from}.`, from, to: at };
}

// Gộp giờ ra vào yêu cầu buổi sáng để người duyệt chỉ xử lý một dòng. Có hai chỗ cho ảnh: khi quá chỗ thì giữ một ảnh vào và một ảnh ra.
export function mergeLeaveReport(
  open: { time_from: string | null; note: string | null; photo_1: string | null; photo_2: string | null },
  report: { to: string; note: string; photos: string[] },
) {
  const from = String(open.time_from || "").slice(0, 5);
  if (!from || !/^\d{2}:\d{2}$/.test(report.to) || report.to <= from) return null;
  const photos = [...new Set([open.photo_1, open.photo_2, ...report.photos].filter((url): url is string => Boolean(url)))];
  const kept = photos.length > 2 ? [photos[0], report.photos[0] || photos[1]] : photos;
  return { time_to: report.to, note: [open.note, report.note].filter(Boolean).join(" "), photo_1: kept[0] || null, photo_2: kept[1] || null };
}
