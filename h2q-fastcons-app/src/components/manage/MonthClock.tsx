"use client";

import { useEffect, useMemo, useState } from "react";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { getJson, invalidateAfterMutation } from "@/lib/api/cache";
import { DeskTabs } from "@/components/ui/DeskTabs";
import { groupPeople, isFixedPay, khoiLabel } from "@/lib/construction/khoi";
import { askConfirm } from "@/components/ui/ConfirmHost";
import { claimPhotoHref } from "@/lib/construction/claim-photo";
import { staffDaysOf } from "@/lib/construction/month-staff";

type Punch = { id: string; kind: string; at: string; review: string; gpsLabel?: string; gpsFlag?: string; gpsMeters?: number | null; gpsLat?: number | null; gpsLng?: number | null };
type Row = {
  id: string;
  group: "nhan_vien" | "cong_nhan";
  worker_id: string;
  worker_name: string;
  project_id: string;
  project_name: string;
  work_date: string;
  start: string;
  end: string;
  ot_start: string;
  ot_end: string;
  ot_minutes: number;
  missing: boolean;
  status?: string;
  note?: string;
  attendance_id?: string;
  review: string;
  punches: Punch[];
  leave?: string;
  leaveClash?: boolean;
  leaveOnly?: boolean;
};
type StaffSum = { id: string; name: string; khoi: string; workDays: number; halfDays: number; saturday: number; sunday: number; restDays: number; otHours: number; extraDays: number; pendingHours: number; missingDays: number; missingKhoi: boolean; paidLeave?: number; unpaidLeave?: number };
type Claim = { id: string; worker_id: string; work_date: string; kind: string; note: string; time_from: string | null; time_to: string | null; hours: number; status: string; photo_1?: string | null; photo_2?: string | null };
export type GpsFailRow = { id: string; worker_name: string; work_date: string; kind: string; at: string; place: string; reason: string; device: string; later: string };
type Pack = {
  gpsFails?: GpsFailRow[];
  closed: boolean;
  canVeto: boolean;
  canEdit: boolean;
  seeGps: boolean;
  summary: { people: number; days: number; missing: number; otHours: number; vetoed: number };
  staffSummary?: StaffSum[];
  claims?: Claim[];
  rows: Row[];
  projects: { id: string; code: string; name: string }[];
  sql?: string;
};

export function MonthClock() {
  const today = todayInHoChiMinh();
  const [period, setPeriod] = useState(today.slice(0, 7));
  const [project, setProject] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [pack, setPack] = useState<Pack | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [restWorker, setRestWorker] = useState("");
  const [restDate, setRestDate] = useState("");
  const [sundayDate, setSundayDate] = useState("");

  async function load(force = false) {
    const params = new URLSearchParams({ period, project, q: query, status });
    const entry = await getJson(`/api/attendance/month?${params}`, force);
    const body = (entry.body || {}) as Pack & { message?: string; sql?: string };
    if (!entry.ok) {
      setMessage(body.message || "Không tải được tổng kết.");
      return;
    }
    setPack(body);
    setMessage(body.sql || "");
  }

  useEffect(() => {
    const boot = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(boot);
  }, [period, project, status, query]);

  const rows = useMemo(() => pack?.rows || [], [pack]);
  const staffRows = useMemo(() => rows.filter((row) => row.group === "nhan_vien"), [rows]);
  const workerRows = useMemo(() => rows.filter((row) => row.group === "cong_nhan"), [rows]);
  const canEdit = Boolean(pack?.canEdit) && !pack?.closed;

  async function veto(payload: Record<string, string>) {
    setBusy(true);
    const response = await fetch("/api/attendance/month", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...payload, period }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không lưu được.");
      return;
    }
    invalidateAfterMutation("/api/attendance/month");
    await load(true);
  }

  async function closeMonth() {
    if (!(await askConfirm(`Chốt tháng ${period}?`))) return;
    setBusy(true);
    const response = await fetch("/api/attendance/month", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "close", period }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không chốt được tháng.");
      return;
    }
    invalidateAfterMutation("/api/attendance/month");
    await load(true);
  }

  async function reviewClaim(id: string, status: "nhan" | "khong", extra: Record<string, unknown> = {}) {
    setBusy(true);
    const response = await fetch("/api/attendance/claims", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "review", id, status, ...extra }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      if (String(body.message || "").includes("admin đã sửa") && extra.confirm_edit !== true && await askConfirm("Ngày này đã sửa tay. Đè giờ?")) {
        await reviewClaim(id, status, { ...extra, confirm_edit: true });
        return;
      }
      setMessage(body.message || "Không duyệt được.");
      return;
    }
    invalidateAfterMutation("/api/attendance/month");
    await load(true);
  }

  async function markRest() {
    setBusy(true);
    const response = await fetch("/api/attendance/month", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "rest", worker_id: restWorker, rest_date: restDate, sunday_date: sundayDate }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không ghi được nghỉ bù.");
      return;
    }
    invalidateAfterMutation("/api/attendance/month");
    await load(true);
  }

  return (
    <div className="space-y-3">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      <div className="grid gap-2 lg:grid-cols-[11rem_minmax(0,1fr)_auto_auto]">
        <input type="month" className="field min-h-12" value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Tháng" />
        <input className="field min-h-12 text-base" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Gõ tên người" aria-label="Tìm tên" />
        <a className="btn btn-secondary min-h-12 w-full" href={`/api/attendance/month/xlsx?period=${encodeURIComponent(period)}`}>Tải Excel</a>
        {pack?.closed ? <p className="self-center text-sm text-slate-600">Tháng này đã chốt.</p> : (
          <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy} onClick={() => void closeMonth()}>Chốt tháng</button>
        )}
      </div>
      <div className="phone-chips flex flex-wrap gap-2">
        <button type="button" className={`btn min-h-12 ${!project ? "btn-primary" : "btn-secondary"}`} onClick={() => setProject("")}>Mọi khách</button>
        {(pack?.projects || []).slice(0, 4).map((site) => (
          <button key={site.id} type="button" className={`btn min-h-12 ${project === site.id ? "btn-primary" : "btn-secondary"}`} onClick={() => setProject(site.id)}>{site.name}</button>
        ))}
      </div>
      <div className="phone-chips flex flex-wrap gap-2">
        {[
          ["", "Mọi tình trạng"],
          ["thieu", "Thiếu chấm"],
          ["tang_ca", "Có làm thêm"],
          ["phu_quyet", "Có phủ quyết"],
          ...(pack?.seeGps ? [["lech", "Lệch hoặc nghi ảo"] as const] : []),
        ].map(([id, label]) => (
          <button key={id || "all"} type="button" className={`btn min-h-12 ${status === id ? "btn-primary" : "btn-secondary"}`} onClick={() => setStatus(id)}>{label}</button>
        ))}
      </div>
      {pack ? (
        <p className="rounded-2xl bg-white px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200">
          {pack.summary.people} người · {pack.summary.days} ngày công · thiếu {pack.summary.missing} · làm thêm {pack.summary.otHours} giờ · phủ quyết {pack.summary.vetoed}
        </p>
      ) : null}
      {pack?.seeGps && pack.gpsFails?.length ? <GpsFailList rows={pack.gpsFails} /> : null}
      <DeskTabs tabs={["Tổng hợp", "Nhân viên", "Công nhân", "Chờ duyệt", ...(canEdit ? ["Nghỉ bù"] : [])]}>
        <StaffSummaryTable rows={pack?.staffSummary || []} days={staffRows} seeGps={Boolean(pack?.seeGps)} />
        <StaffTable rows={staffRows} seeGps={Boolean(pack?.seeGps)} canVeto={Boolean(pack?.canVeto) && !pack?.closed} canEdit={canEdit} busy={busy} onVeto={veto} />
        <WorkerTable rows={workerRows} canVeto={Boolean(pack?.canVeto) && !pack?.closed} canEdit={canEdit} busy={busy} onVeto={veto} />
        <ClaimTable claims={(pack?.claims || []).filter((row) => row.status === "cho")} names={new Map((pack?.staffSummary || []).map((row) => [row.id, row.name]))} busy={busy} closed={Boolean(pack?.closed)} onReview={reviewClaim} />
        {canEdit ? (
          <div className="grid gap-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200 lg:grid-cols-[1fr_10rem_10rem_auto]">
            <select className="field min-h-11" value={restWorker} onChange={(event) => setRestWorker(event.target.value)} aria-label="Người nghỉ bù">
              <option value="">Chọn người</option>
              {(pack?.staffSummary || []).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
            <input type="date" className="field" value={restDate} onChange={(event) => setRestDate(event.target.value)} aria-label="Ngày nghỉ bù" />
            <input type="date" className="field" value={sundayDate} onChange={(event) => setSundayDate(event.target.value)} aria-label="Chủ nhật đã làm" />
            <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy || !restWorker} onClick={() => void markRest()}>Nghỉ bù</button>
          </div>
        ) : null}
      </DeskTabs>
    </div>
  );
}

export function GpsFailList({ rows }: { rows: GpsFailRow[] }) {
  return (
    <details className="group rounded-2xl bg-white ring-1 ring-amber-200">
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm font-semibold text-amber-900">
        <span>Lỗi vị trí khi chấm · {rows.length}</span>
        <span className="shrink-0 text-xs text-[#9A3412] group-open:hidden">Xổ ra</span>
        <span className="hidden shrink-0 text-xs text-[#9A3412] group-open:inline">Thu vào</span>
      </summary>
      <ul className="border-t border-slate-100">
        {rows.map((row) => (
          <li key={row.id} className="border-b border-slate-100 px-3 py-2 text-sm last:border-0">
            <p className="font-semibold text-slate-950">{row.worker_name || "Nhân viên"} · {row.work_date} · {labelOf(row.kind)} {row.at}</p>
            <p className="text-amber-900">{row.reason}{row.device ? ` · ${row.device}` : ""}{row.place ? ` · ${row.place}` : ""}</p>
            <p className={row.later ? "text-emerald-800" : "text-slate-600"}>{row.later ? `Đã chấm lại được lúc ${row.later}` : "Chưa chấm lại được"}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}

function StaffSummaryTable({ rows, days, seeGps }: { rows: StaffSum[]; days: Row[]; seeGps: boolean }) {
  const [picked, setPicked] = useState("");
  if (!rows.length) return <p className="text-sm text-slate-500">Chưa có nhân viên trong tháng này.</p>;
  const groups = groupPeople(rows);
  const person = rows.find((row) => row.id === picked) || null;
  const personDays = staffDaysOf(days, picked);
  return (
    <div className="clock-split">
      <div className={`clock-split-list ${person ? "max-lg:hidden" : ""}`}>
        <p className="mb-2 text-sm font-semibold text-[#9A3412]">Danh sách</p>
        {groups.map((group) => (
          <section key={group.id || "none"} className="mb-2 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
            <h2 className="border-b border-slate-100 px-3 py-2 text-sm font-semibold text-[#9A3412]">{group.label} · {group.people.length}</h2>
            <ul>
              {group.people.map((row) => (
                <li key={row.id} className="border-b border-slate-100 last:border-0">
                  <button type="button" className={`flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left ${picked === row.id ? "bg-[#FFF7ED]" : ""}`} onClick={() => setPicked(row.id)}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-slate-950">{row.name}{row.missingKhoi ? " · thiếu khối" : ""}</span>
                      <span className="block text-xs text-slate-500">{isFixedPay(row.khoi) ? "Lương cố định" : `${row.workDays} công`}{row.missingDays ? ` · thiếu ${row.missingDays}` : ""}{row.pendingHours ? ` · chờ ${row.pendingHours} giờ` : ""}</span>
                    </span>
                    <span className="text-xs font-semibold text-[#9A3412]">Mở</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className={`clock-split-detail ${person ? "" : "max-lg:hidden"}`} role="dialog" aria-label={person?.name || "Thông tin người"}>
        <p className="mb-2 text-sm font-semibold text-[#9A3412]">Thông tin</p>
        {person ? (
          <div className="max-h-[70dvh] space-y-3 overflow-y-auto rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <div className="flex items-center justify-between gap-3">
              <h2 className="section-title">{person.name}</h2>
              <button type="button" className="min-h-12 px-3 text-sm font-semibold text-[#9A3412] lg:hidden" onClick={() => setPicked("")}>Quay lại danh sách</button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <p data-label="Khối">Khối <b>{khoiLabel(person.khoi)}</b></p>
              <p data-label="Công">Công <b>{isFixedPay(person.khoi) ? "Lương cố định" : person.workDays}</b></p>
              <p data-label="Nửa công">Nửa công <b>{person.halfDays}</b></p>
              <p data-label="Thứ 7">Thứ 7 <b>{person.saturday}</b></p>
              <p data-label="Chủ nhật">Chủ nhật <b>{person.sunday}</b></p>
              <p data-label="Nghỉ bù">Nghỉ bù <b>{person.restDays}</b></p>
              <p data-label="Làm thêm">Làm thêm <b>{person.otHours}</b></p>
              <p data-label="Ngày thêm">Ngày thêm <b>{person.extraDays}</b></p>
              <p data-label="Chờ duyệt">Chờ duyệt <b>{person.pendingHours}</b></p>
              <p data-label="Thiếu chấm">Thiếu chấm <b>{person.missingDays}</b></p>
              <p data-label="Nghỉ có lương">Nghỉ có lương <b>{person.paidLeave || 0}</b></p>
              <p data-label="Nghỉ không lương">Nghỉ không lương <b>{person.unpaidLeave || 0}</b></p>
            </div>
            <h3 className="text-sm font-semibold text-[#9A3412]">Từng ngày</h3>
            {personDays.length ? (
              <ul className="space-y-2">
                {personDays.map((day) => (
                  <li key={day.id} className="rounded-xl bg-slate-50 px-3 py-2 text-sm ring-1 ring-slate-200">
                    <p className="font-semibold text-slate-950">{day.work_date}{day.project_name ? ` · ${day.project_name}` : ""}</p>
                    <p className="text-slate-600">{timeText(day)}{day.missing ? " · thiếu chấm" : ""}</p>
                    <LeaveTag row={day} />
                    {day.note ? <p className="text-slate-600">{day.note}</p> : null}
                    {day.punches.map((punch) => (
                      <p key={punch.id} className="flex flex-wrap gap-x-2">
                        <span>{labelOf(punch.kind)} {punch.at}</span>
                        {punch.review === "phu_quyet" ? <span className="font-semibold text-red-700">Phủ quyết</span> : null}
                        {seeGps && gpsNote(punch) ? <span className="text-slate-600">{gpsNote(punch)}</span> : null}
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">Chưa có lần tự chấm trong tháng, hoặc bộ lọc đang ẩn các ngày này.</p>
            )}
          </div>
        ) : (
          <p className="rounded-2xl bg-white px-3 py-3 text-sm text-slate-600 ring-1 ring-slate-200">Chọn một người trong danh sách.</p>
        )}
      </div>
    </div>
  );
}

function ClaimTable({ claims, names, busy, closed, onReview }: { claims: Claim[]; names: Map<string, string>; busy: boolean; closed: boolean; onReview: (id: string, status: "nhan" | "khong", extra?: Record<string, unknown>) => Promise<void> }) {
  const [picked, setPicked] = useState("");
  if (!claims.length) return <p className="text-sm text-slate-500">Không còn yêu cầu chờ duyệt.</p>;
  const row = claims.find((item) => item.id === picked) || null;
  return (
    <div className="clock-split">
      <div className={`clock-split-list ${row ? "max-lg:hidden" : ""}`}>
        <p className="mb-2 text-sm font-semibold text-[#9A3412]">Danh sách</p>
        <ul className="space-y-2">
          {claims.map((item) => (
            <li key={item.id}>
              <button type="button" className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left ring-1 ring-slate-200 ${picked === item.id ? "bg-[#FFF7ED]" : "bg-white"}`} onClick={() => setPicked(item.id)}>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-slate-950">{names.get(item.worker_id) || "Nhân viên"}</span>
                  <span className="block text-xs text-slate-500">{String(item.work_date).slice(0, 10)} · {item.kind === "lam_them" ? "Làm thêm" : "Sửa đổi"}</span>
                </span>
                <span className="text-xs font-semibold text-[#9A3412]">Mở</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className={`clock-split-detail ${row ? "" : "max-lg:hidden"}`}>
        <p className="mb-2 text-sm font-semibold text-[#9A3412]">Thông tin</p>
        {row ? (
          <div className="space-y-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <button type="button" className="min-h-12 text-sm font-semibold text-[#9A3412] lg:hidden" onClick={() => setPicked("")}>Quay lại danh sách</button>
            <p className="font-semibold text-slate-950">{names.get(row.worker_id) || "Nhân viên"} · {String(row.work_date).slice(0, 10)}</p>
            <p className="text-sm text-slate-600">{row.kind === "lam_them" ? "Làm thêm" : "Sửa đổi"} · {row.note}</p>
            {row.kind === "sua_ngay" && (!row.time_from || !row.time_to) ? <p className="text-sm text-amber-800">Cần đủ giờ vào (Từ) và giờ ra (Đến) mới nhận được.</p> : null}
            <ClaimPhotos photo1={row.photo_1} photo2={row.photo_2} />
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="field-label">Từ</span><input id={`from-${row.id}`} type="time" className="field mt-1" defaultValue={row.time_from || ""} disabled={closed} /></label>
              <label className="block"><span className="field-label">Đến</span><input id={`to-${row.id}`} type="time" className="field mt-1" defaultValue={row.time_to || ""} disabled={closed} /></label>
            </div>
            {row.kind === "lam_them" ? <label className="block"><span className="field-label">Giờ</span><input id={`hours-${row.id}`} type="number" step="0.1" className="field mt-1" defaultValue={row.hours} disabled={closed} /></label> : null}
            {closed ? null : (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy} onClick={() => {
                  const timeFrom = (document.getElementById(`from-${row.id}`) as HTMLInputElement | null)?.value || "";
                  const timeTo = (document.getElementById(`to-${row.id}`) as HTMLInputElement | null)?.value || "";
                  const hours = Number((document.getElementById(`hours-${row.id}`) as HTMLInputElement | null)?.value);
                  const extra: Record<string, unknown> = { time_from: timeFrom, time_to: timeTo, hours };
                  void onReview(row.id, "nhan", extra);
                }}>Nhận</button>
                <button type="button" className="btn btn-secondary min-h-12 w-full" disabled={busy} onClick={() => {
                  const note = window.prompt("Lý do không nhận") || "";
                  if (note.trim()) void onReview(row.id, "khong", { review_note: note });
                }}>Không nhận</button>
              </div>
            )}
          </div>
        ) : (
          <p className="rounded-2xl bg-white px-3 py-3 text-sm text-slate-600 ring-1 ring-slate-200">Chọn một yêu cầu trong danh sách.</p>
        )}
      </div>
    </div>
  );
}

function ClaimPhotos({ photo1, photo2 }: { photo1?: string | null; photo2?: string | null }) {
  const urls = [photo1, photo2].map((url) => claimPhotoHref(String(url || ""))).filter(Boolean);
  if (!urls.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {urls.map((url) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          <img src={url} alt="Ảnh minh chứng" className="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200" />
        </a>
      ))}
    </div>
  );
}

function statusLabel(status?: string) {
  if (status === "Nửa ngày") return "Nửa ca";
  if (status === "Có mặt") return "Đủ ca";
  return status || "";
}

function timeText(row: Pick<Row, "start" | "end" | "status" | "leaveOnly">) {
  if (row.leaveOnly) return statusLabel(row.status);
  return `${row.start || "—"}–${row.end || "chưa tan ca"} · ${statusLabel(row.status)}`;
}

function LeaveTag({ row }: { row: Pick<Row, "leave" | "leaveClash"> }) {
  if (!row.leave) return null;
  return (
    <span className="block text-amber-800">
      {row.leave}
      {row.leaveClash ? <b className="ml-1 text-red-700">· Nghỉ mà có chấm</b> : null}
    </span>
  );
}

function StaffTable({ rows, seeGps, canVeto, canEdit, busy, onVeto }: { rows: Row[]; seeGps: boolean; canVeto: boolean; canEdit: boolean; busy: boolean; onVeto: (payload: Record<string, string>) => Promise<void> }) {
  const [picked, setPicked] = useState("");
  if (!rows.length) return <p className="text-sm text-slate-500">Chưa có nhân viên tự chấm trong tháng này.</p>;
  const row = rows.find((item) => item.id === picked) || null;
  return (
    <div className="clock-split">
      <div className={`clock-split-list ${row ? "max-lg:hidden" : ""}`}>
        <p className="mb-2 text-sm font-semibold text-[#9A3412]">Danh sách</p>
        <div className="phone-table hidden lg:block overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-3 py-2">Người</th>
                <th className="px-3 py-2">Ngày</th>
                <th className="px-3 py-2">Khách</th>
                <th className="px-3 py-2">Vào</th>
                <th className="px-3 py-2">Ra</th>
                <th className="px-3 py-2">Công</th>
              </tr>
            </thead>
            <tbody className="list-rows">
              {rows.map((item) => (
                <tr key={item.id} className={`cursor-pointer border-b border-slate-100 ${picked === item.id ? "bg-[#FFF7ED]" : ""}`} onClick={() => setPicked(item.id)}>
                  <td className="px-3 py-2 font-semibold text-slate-950" data-label="Người">{item.worker_name}</td>
                  <td className="px-3 py-2 whitespace-nowrap" data-label="Ngày">{item.work_date}</td>
                  <td className="px-3 py-2" data-label="Khách">{item.project_name || "—"}</td>
                  <td className="px-3 py-2 whitespace-nowrap" data-label="Vào">{item.start || "—"}</td>
                  <td className="px-3 py-2 whitespace-nowrap" data-label="Ra">{item.end || (item.leaveOnly ? "—" : "chưa tan ca")}</td>
                  <td className="px-3 py-2 whitespace-nowrap" data-label="Công">{statusLabel(item.status)}{item.missing ? " · thiếu chấm" : ""}<LeaveTag row={item} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="list-rows space-y-2 lg:hidden">
          {rows.map((item) => (
            <li key={item.id}>
              <button type="button" className={`w-full rounded-xl px-3 py-2 text-left ring-1 ring-slate-200 ${picked === item.id ? "bg-[#FFF7ED]" : "bg-white"}`} onClick={() => setPicked(item.id)}>
                <p className="text-sm font-semibold text-slate-950">{item.worker_name} · {item.work_date}</p>
                <p className="text-sm text-slate-600">{timeText(item)}{item.missing ? " · thiếu chấm" : ""}</p>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className={`clock-split-detail ${row ? "" : "max-lg:hidden"}`}>
        <p className="mb-2 text-sm font-semibold text-[#9A3412]">Thông tin</p>
        {row ? (
          <div className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <button type="button" className="min-h-12 text-sm font-semibold text-[#9A3412] lg:hidden" onClick={() => setPicked("")}>Quay lại danh sách</button>
            <p className="font-semibold text-slate-950">{row.worker_name} · {row.work_date}{row.project_name ? ` · ${row.project_name}` : ""}</p>
            <p className="text-sm text-slate-600">{timeText(row)}{row.missing ? " · thiếu chấm" : ""}</p>
            <LeaveTag row={row} />
            {row.note ? <p className="text-sm text-slate-600">{row.note}</p> : null}
            {row.punches.map((punch) => (
              <div key={punch.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span>{labelOf(punch.kind)} {punch.at}</span>
                <span>{punch.review === "phu_quyet" ? "Phủ quyết" : "Đồng ý"}</span>
                {seeGps ? <span className="text-slate-600">{gpsNote(punch)}</span> : null}
                {canVeto ? (
                  <button type="button" className="btn btn-secondary min-h-12 w-full" disabled={busy} onClick={() => void onVeto({ punch_id: punch.id, review: punch.review === "phu_quyet" ? "dong_y" : "phu_quyet" })}>
                    {punch.review === "phu_quyet" ? "Đồng ý lại" : "Phủ quyết"}
                  </button>
                ) : null}
              </div>
            ))}
            {canEdit && !row.leaveOnly ? <EditDay row={row} busy={busy} onSave={onVeto} /> : null}
          </div>
        ) : (
          <p className="rounded-2xl bg-white px-3 py-3 text-sm text-slate-600 ring-1 ring-slate-200">Chọn một ngày trong danh sách.</p>
        )}
      </div>
    </div>
  );
}

function WorkerTable({ rows, canVeto, canEdit, busy, onVeto }: { rows: Row[]; canVeto: boolean; canEdit: boolean; busy: boolean; onVeto: (payload: Record<string, string>) => Promise<void> }) {
  const [picked, setPicked] = useState("");
  if (!rows.length) return <p className="text-sm text-slate-500">Chưa có công nhân được chấm trong tháng này.</p>;
  const row = rows.find((item) => item.id === picked) || null;
  return (
    <div className="clock-split">
      <div className={`clock-split-list ${row ? "max-lg:hidden" : ""}`}>
        <p className="mb-2 text-sm font-semibold text-[#9A3412]">Danh sách</p>
        <div className="phone-table hidden lg:block overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-3 py-2">Người</th>
                <th className="px-3 py-2">Ngày</th>
                <th className="px-3 py-2">Khách</th>
                <th className="px-3 py-2">Vào</th>
                <th className="px-3 py-2">Ra</th>
                <th className="px-3 py-2">Công</th>
              </tr>
            </thead>
            <tbody className="list-rows">
              {rows.map((item) => (
                <tr key={item.id} className={`cursor-pointer border-b border-slate-100 ${picked === item.id ? "bg-[#FFF7ED]" : ""}`} onClick={() => setPicked(item.id)}>
                  <td className="px-3 py-2 font-semibold text-slate-950" data-label="Người">{item.worker_name}</td>
                  <td className="px-3 py-2 whitespace-nowrap" data-label="Ngày">{item.work_date}</td>
                  <td className="px-3 py-2" data-label="Khách">{item.project_name}</td>
                  <td className="px-3 py-2 whitespace-nowrap" data-label="Vào">{item.start || "—"}</td>
                  <td className="px-3 py-2 whitespace-nowrap" data-label="Ra">{item.end || "—"}</td>
                  <td className="px-3 py-2 whitespace-nowrap" data-label="Công">{statusLabel(item.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="list-rows space-y-2 lg:hidden">
          {rows.map((item) => (
            <li key={item.id}>
              <button type="button" className={`w-full rounded-xl bg-white px-3 py-2 text-left text-sm ring-1 ring-slate-200 ${picked === item.id ? "bg-[#FFF7ED]" : ""}`} onClick={() => setPicked(item.id)}>
                {item.worker_name} · {item.work_date} · {item.start || "—"}–{item.end || "—"} · {statusLabel(item.status)}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className={`clock-split-detail ${row ? "" : "max-lg:hidden"}`}>
        <p className="mb-2 text-sm font-semibold text-[#9A3412]">Thông tin</p>
        {row ? (
          <div className="space-y-2 rounded-2xl bg-white p-3 text-sm ring-1 ring-slate-200">
            <button type="button" className="min-h-12 text-sm font-semibold text-[#9A3412] lg:hidden" onClick={() => setPicked("")}>Quay lại danh sách</button>
            <p className="font-semibold text-slate-950">{row.worker_name} · {row.work_date} · {row.project_name}</p>
            <p>{row.start || "—"}–{row.end || "—"} · {statusLabel(row.status)} · {row.review === "phu_quyet" ? "Phủ quyết" : "Đồng ý"}</p>
            {row.note ? <p className="text-slate-600">{row.note}</p> : null}
            {canVeto ? (
              <button type="button" className="btn btn-secondary min-h-12 w-full" disabled={busy} onClick={() => void onVeto({ attendance_id: row.attendance_id || row.id, review: row.review === "phu_quyet" ? "dong_y" : "phu_quyet" })}>
                {row.review === "phu_quyet" ? "Đồng ý lại" : "Phủ quyết"}
              </button>
            ) : null}
            {canEdit && !row.leaveOnly ? <EditDay row={row} busy={busy} onSave={onVeto} /> : null}
          </div>
        ) : (
          <p className="rounded-2xl bg-white px-3 py-3 text-sm text-slate-600 ring-1 ring-slate-200">Chọn một ngày trong danh sách.</p>
        )}
      </div>
    </div>
  );
}

function EditDay({ row, busy, onSave }: { row: Row; busy: boolean; onSave: (payload: Record<string, string>) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(row.start);
  const [end, setEnd] = useState(row.end);
  const [status, setStatus] = useState(row.status || "Nửa ngày");
  const [note, setNote] = useState(row.note || "");
  const stamp = `${row.id}|${row.start}|${row.end}|${row.status}|${row.note}`;
  const [seen, setSeen] = useState(stamp);
  if (seen !== stamp) {
    setSeen(stamp);
    setStart(row.start);
    setEnd(row.end);
    setStatus(row.status || "Nửa ngày");
    setNote(row.note || "");
  }

  const payload = {
    attendance_id: row.attendance_id || (row.group === "cong_nhan" ? row.id : ""),
    worker_id: row.worker_id,
    project_id: row.project_id,
    work_date: row.work_date,
    start,
    end,
    status,
    note,
  };

  return (
    <div className="space-y-2">
      <div className="phone-actions flex flex-wrap gap-2">
        {row.status === "Nửa ngày" || (row.status === "Vắng" && row.start) ? (
          <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy} onClick={() => void onSave({ ...payload, kind: "credit", status: "Có mặt" })}>
            Chấm đúng công
          </button>
        ) : null}
        <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={() => setOpen((value) => !value)}>
          {open ? "Đóng sửa" : "Sửa công"}
        </button>
      </div>
      {open ? (
        <div className="space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">Giờ vào</span>
              <input type="time" className="field mt-1 min-h-12" value={start} onChange={(event) => setStart(event.target.value)} aria-label="Giờ vào" />
            </label>
            <label className="block">
              <span className="field-label">Giờ ra</span>
              <input type="time" className="field mt-1 min-h-12" value={end} onChange={(event) => setEnd(event.target.value)} aria-label="Giờ ra" />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[["Có mặt", "Đủ ca"], ["Nửa ngày", "Nửa ca"], ["Vắng", "Vắng"]].map(([id, label]) => (
              <button key={id} type="button" className={`btn min-h-12 ${status === id ? "btn-primary" : "btn-secondary"}`} onClick={() => setStatus(id)}>{label}</button>
            ))}
          </div>
          <label className="block">
            <span className="field-label">Ghi chú</span>
            <textarea className="field mt-1 min-h-16 text-base" value={note} onChange={(event) => setNote(event.target.value)} aria-label="Ghi chú sửa công" />
          </label>
          <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy} onClick={() => void onSave({ ...payload, kind: "edit" })}>
            Lưu sửa công
          </button>
        </div>
      ) : null}
    </div>
  );
}

function gpsNote(punch: Punch) {
  if (punch.gpsMeters != null) return `Lệch ${punch.gpsMeters} m`;
  return punch.gpsLabel || "";
}

function labelOf(kind: string) {
  if (kind === "vao") return "Vào ca";
  if (kind === "tan") return "Tan ca";
  if (kind === "tang_ca_vao") return "Làm thêm cũ";
  return "Hết làm thêm cũ";
}
