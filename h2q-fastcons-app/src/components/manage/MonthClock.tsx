"use client";

import { useEffect, useMemo, useState } from "react";
import { todayInHoChiMinh } from "@/lib/construction/rules";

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
};
type Pack = {
  closed: boolean;
  canVeto: boolean;
  canEdit: boolean;
  seeGps: boolean;
  summary: { people: number; days: number; missing: number; otHours: number; vetoed: number };
  rows: Row[];
  projects: { id: string; code: string; name: string }[];
};

const TABS = [
  ["tong", "Tất cả"],
  ["nhan_vien", "Nhân viên"],
  ["cong_nhan", "Công nhân"],
] as const;

export function MonthClock() {
  const today = todayInHoChiMinh();
  const [period, setPeriod] = useState(today.slice(0, 7));
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("tong");
  const [project, setProject] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [pack, setPack] = useState<Pack | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  async function load() {
    const params = new URLSearchParams({ period, project, q: query, status, group: tab === "tong" ? "" : tab });
    const response = await fetch(`/api/attendance/month?${params}`, { credentials: "include" });
    const body = await response.json();
    if (!response.ok) {
      setMessage(body.message || "Không tải được tổng kết.");
      return;
    }
    setPack(body);
    setMessage("");
  }

  useEffect(() => {
    void load();
  }, [period, tab, project, status, query]);

  const rows = pack?.rows || [];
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
    await load();
  }

  async function closeMonth() {
    if (!window.confirm(`Chốt tháng ${period}?`)) return;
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
    await load();
  }

  return (
    <div className="space-y-3">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      <div className="phone-actions flex flex-wrap gap-2">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`btn min-h-12 min-w-[6.5rem] flex-1 ${tab === id ? "btn-primary" : "btn-secondary"}`}>{label}</button>
        ))}
      </div>
      <label className="block">
        <span className="field-label">Tháng</span>
        <input type="month" className="field mt-1 min-h-12" value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Tháng" />
      </label>
      <label className="block">
        <span className="field-label">Tìm tên</span>
        <input className="field mt-1 min-h-12 text-base" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Gõ tên người" aria-label="Tìm tên" />
      </label>
      <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={() => setFilterOpen((open) => !open)}>
        {filterOpen ? "Xong lọc" : "Lọc khách hàng và tình trạng"}
      </button>
      {filterOpen ? (
        <>
          <section className="space-y-2">
            <p className="field-label">Khách hàng</p>
            <div className="grid gap-2">
              <button type="button" className={`btn min-h-12 ${!project ? "btn-primary" : "btn-secondary"}`} onClick={() => setProject("")}>Mọi khách hàng</button>
              {(pack?.projects || []).map((site) => (
                <button key={site.id} type="button" className={`btn min-h-12 ${project === site.id ? "btn-primary" : "btn-secondary"}`} onClick={() => setProject(site.id)}>{site.name}</button>
              ))}
            </div>
          </section>
          <section className="space-y-2">
            <p className="field-label">Tình trạng</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                ["", "Mọi tình trạng"],
                ["thieu", "Thiếu chấm"],
                ["tang_ca", "Có tăng ca"],
                ["phu_quyet", "Có phủ quyết"],
                ...(pack?.seeGps ? [["lech", "Lệch hoặc nghi ảo"] as const] : []),
              ].map(([id, label]) => (
                <button key={id || "all"} type="button" className={`btn min-h-12 ${status === id ? "btn-primary" : "btn-secondary"}`} onClick={() => setStatus(id)}>{label}</button>
              ))}
            </div>
          </section>
        </>
      ) : null}
      {pack ? (
        <div className="grid gap-2 sm:grid-cols-5">
          <Stat label="Người" value={pack.summary.people} />
          <Stat label="Ngày công" value={pack.summary.days} />
          <Stat label="Thiếu chấm" value={pack.summary.missing} />
          <Stat label="Tăng ca" value={`${pack.summary.otHours} giờ`} />
          <Stat label="Phủ quyết" value={pack.summary.vetoed} />
        </div>
      ) : null}
      {pack?.closed ? <p className="text-sm text-slate-600">Tháng này đã chốt.</p> : (
        <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy} onClick={() => void closeMonth()}>Chốt tháng</button>
      )}
      {tab === "tong" ? <DayTable rows={rows} seeGps={Boolean(pack?.seeGps)} canEdit={canEdit} busy={busy} onSave={veto} /> : null}
      {tab === "nhan_vien" ? <StaffTable rows={staffRows} seeGps={Boolean(pack?.seeGps)} canVeto={Boolean(pack?.canVeto) && !pack?.closed} canEdit={canEdit} busy={busy} onVeto={veto} /> : null}
      {tab === "cong_nhan" ? <WorkerTable rows={workerRows} canVeto={Boolean(pack?.canVeto) && !pack?.closed} canEdit={canEdit} busy={busy} onVeto={veto} /> : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-white px-3 py-3 ring-1 ring-slate-200">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-lg font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function statusLabel(status?: string) {
  if (status === "Nửa ngày") return "Nửa ca";
  if (status === "Có mặt") return "Đủ ca";
  return status || "";
}

function DayTable({ rows, seeGps, canEdit, busy, onSave }: { rows: Row[]; seeGps: boolean; canEdit: boolean; busy: boolean; onSave: (payload: Record<string, string>) => Promise<void> }) {
  if (!rows.length) return <p className="text-sm text-slate-500">Tháng này chưa có dòng chấm.</p>;
  return (
    <>
      <div className="phone-table hidden lg:block overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2">Người</th>
              <th className="px-3 py-2">Ngày</th>
              <th className="px-3 py-2">Khách</th>
              <th className="px-3 py-2">Vào</th>
              <th className="px-3 py-2">Ra</th>
              <th className="px-3 py-2">Công</th>
              <th className="px-3 py-2">Tăng ca</th>
              <th className="px-3 py-2">Ghi chú</th>
              {canEdit ? <th className="px-3 py-2">Sửa</th> : null}
            </tr>
          </thead>
          <tbody className="list-rows">
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-slate-100 align-top">
                <td className="px-3 py-2 font-semibold text-slate-950" data-label="Người">{row.worker_name}<span className="mt-0.5 block text-xs font-normal text-slate-500">{row.group === "nhan_vien" ? "Nhân viên" : "Công nhân"}</span></td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Ngày">{row.work_date}</td>
                <td className="px-3 py-2" data-label="Khách">{row.project_name}</td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Vào">{row.start || "—"}</td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Ra">{row.end || "—"}</td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Công">{statusLabel(row.status)}{row.review !== "dong_y" ? " · Phủ quyết" : ""}</td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Tăng ca">{row.ot_minutes ? `${Math.round((row.ot_minutes / 60) * 10) / 10} giờ` : "—"}</td>
                <td className="px-3 py-2 text-slate-600" data-label="Ghi chú">{row.note || "—"}{seeGps && row.punches.length ? ` · Đối chiếu nhà máy: ${row.punches.map((punch) => punch.gpsLabel).filter(Boolean).join(" · ")}` : ""}</td>
                {canEdit ? <td className="px-3 py-2" data-label="Sửa"><EditDay row={row} busy={busy} onSave={onSave} /></td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="list-rows space-y-2 lg:hidden">
        {rows.map((row) => (
          <li key={row.id} className="space-y-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
            <p className="font-semibold text-slate-950">{row.worker_name} · {row.work_date}</p>
            <p className="text-slate-600">{row.project_name} · {row.group === "nhan_vien" ? "Nhân viên" : "Công nhân"}</p>
            <p className="text-slate-600">{row.start || "—"}–{row.end || "—"} · {statusLabel(row.status)}{row.ot_minutes ? ` · tăng ca ${Math.round((row.ot_minutes / 60) * 10) / 10} giờ` : ""}{row.review !== "dong_y" ? " · Phủ quyết" : ""}</p>
            {row.note ? <p className="text-slate-600">{row.note}</p> : null}
            {seeGps && row.punches.length ? <p className="text-slate-600">Đối chiếu nhà máy: {row.punches.map((punch) => punch.gpsLabel || (punch.gpsLat != null ? `check-in ${punch.gpsLat}, ${punch.gpsLng}` : "")).filter(Boolean).join(" · ")}</p> : null}
            {canEdit ? <EditDay row={row} busy={busy} onSave={onSave} /> : null}
          </li>
        ))}
      </ul>
    </>
  );
}

function StaffTable({ rows, seeGps, canVeto, canEdit, busy, onVeto }: { rows: Row[]; seeGps: boolean; canVeto: boolean; canEdit: boolean; busy: boolean; onVeto: (payload: Record<string, string>) => Promise<void> }) {
  if (!rows.length) return <p className="text-sm text-slate-500">Chưa có nhân viên tự chấm trong tháng này.</p>;
  return (
    <>
      <div className="phone-table hidden lg:block overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2">Người</th>
              <th className="px-3 py-2">Ngày</th>
              <th className="px-3 py-2">Khách</th>
              <th className="px-3 py-2">Vào</th>
              <th className="px-3 py-2">Ra</th>
              <th className="px-3 py-2">Công</th>
              <th className="px-3 py-2">Ghi chú</th>
              <th className="px-3 py-2">Lần chấm</th>
            </tr>
          </thead>
          <tbody className="list-rows">
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-slate-100 align-top">
                <td className="px-3 py-2 font-semibold text-slate-950" data-label="Người">{row.worker_name}</td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Ngày">{row.work_date}</td>
                <td className="px-3 py-2" data-label="Khách">{row.project_name}</td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Vào">{row.start || "—"}</td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Ra">{row.end || "chưa tan ca"}</td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Công">{statusLabel(row.status)}{row.missing ? " · thiếu chấm" : ""}</td>
                <td className="px-3 py-2 text-slate-600" data-label="Ghi chú">{row.note || "—"}</td>
                <td className="px-3 py-2" data-label="Lần chấm">
                  <div className="space-y-2">
                    {row.punches.map((punch) => (
                      <div key={punch.id} className="flex flex-wrap items-center gap-2">
                        <span>{labelOf(punch.kind)} {punch.at}</span>
                        <span>{punch.review === "phu_quyet" ? "Phủ quyết" : "Đồng ý"}</span>
                        {seeGps ? <span className="text-slate-600">Đối chiếu nhà máy: {punch.gpsLabel || "Thiếu vị trí"}{punch.gpsLat != null && punch.gpsLng != null && !(punch.gpsLabel || "").includes("check-in") ? ` · check-in ${punch.gpsLat}, ${punch.gpsLng}` : ""}</span> : null}
                        {canVeto ? (
                          <button type="button" className="btn btn-secondary min-h-12" disabled={busy} onClick={() => void onVeto({ punch_id: punch.id, review: punch.review === "phu_quyet" ? "dong_y" : "phu_quyet" })}>
                            {punch.review === "phu_quyet" ? "Đồng ý lại" : "Phủ quyết"}
                          </button>
                        ) : null}
                      </div>
                    ))}
                    {canEdit ? <EditDay row={row} busy={busy} onSave={onVeto} /> : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="list-rows space-y-2 lg:hidden">
        {rows.map((row) => (
          <li key={row.id} className="space-y-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200">
            <p className="text-sm font-semibold text-slate-950">{row.worker_name} · {row.work_date} · {row.project_name}</p>
            <p className="text-sm text-slate-600">{row.start || "—"}–{row.end || "chưa tan ca"} · {statusLabel(row.status)}{row.missing ? " · thiếu chấm" : ""}</p>
            {row.note ? <p className="text-sm text-slate-600">{row.note}</p> : null}
            {row.punches.map((punch) => (
              <div key={punch.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span>{labelOf(punch.kind)} {punch.at}</span>
                <span>{punch.review === "phu_quyet" ? "Phủ quyết" : "Đồng ý"}</span>
                {seeGps ? <span className="block w-full text-slate-600">Đối chiếu nhà máy: {punch.gpsLabel || "Thiếu vị trí"}{punch.gpsLat != null && punch.gpsLng != null && !(punch.gpsLabel || "").includes("check-in") ? ` · check-in ${punch.gpsLat}, ${punch.gpsLng}` : ""}</span> : null}
                {canVeto ? (
                  <button type="button" className="btn btn-secondary min-h-12 w-full" disabled={busy} onClick={() => void onVeto({ punch_id: punch.id, review: punch.review === "phu_quyet" ? "dong_y" : "phu_quyet" })}>
                    {punch.review === "phu_quyet" ? "Đồng ý lại" : "Phủ quyết"}
                  </button>
                ) : null}
              </div>
            ))}
            {canEdit ? <EditDay row={row} busy={busy} onSave={onVeto} /> : null}
          </li>
        ))}
      </ul>
    </>
  );
}

function WorkerTable({ rows, canVeto, canEdit, busy, onVeto }: { rows: Row[]; canVeto: boolean; canEdit: boolean; busy: boolean; onVeto: (payload: Record<string, string>) => Promise<void> }) {
  if (!rows.length) return <p className="text-sm text-slate-500">Chưa có công nhân được chấm trong tháng này.</p>;
  return (
    <>
      <div className="phone-table hidden lg:block overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2">Người</th>
              <th className="px-3 py-2">Ngày</th>
              <th className="px-3 py-2">Khách</th>
              <th className="px-3 py-2">Vào</th>
              <th className="px-3 py-2">Ra</th>
              <th className="px-3 py-2">Công</th>
              <th className="px-3 py-2">Ghi chú</th>
              <th className="px-3 py-2">Duyệt</th>
            </tr>
          </thead>
          <tbody className="list-rows">
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-slate-100 align-top">
                <td className="px-3 py-2 font-semibold text-slate-950" data-label="Người">{row.worker_name}</td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Ngày">{row.work_date}</td>
                <td className="px-3 py-2" data-label="Khách">{row.project_name}</td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Vào">{row.start || "—"}</td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Ra">{row.end || "—"}</td>
                <td className="px-3 py-2 whitespace-nowrap" data-label="Công">{statusLabel(row.status)}</td>
                <td className="px-3 py-2 text-slate-600" data-label="Ghi chú">{row.note || "—"}</td>
                <td className="px-3 py-2" data-label="Duyệt">
                  <div className="space-y-2">
                    <span>{row.review === "phu_quyet" ? "Phủ quyết" : "Đồng ý"}</span>
                    {canVeto ? (
                      <button type="button" className="btn btn-secondary min-h-12" disabled={busy} onClick={() => void onVeto({ attendance_id: row.attendance_id || row.id, review: row.review === "phu_quyet" ? "dong_y" : "phu_quyet" })}>
                        {row.review === "phu_quyet" ? "Đồng ý lại" : "Phủ quyết"}
                      </button>
                    ) : null}
                    {canEdit ? <EditDay row={row} busy={busy} onSave={onVeto} /> : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="list-rows space-y-2 lg:hidden">
        {rows.map((row) => (
          <li key={row.id} className="space-y-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 flex-1">{row.worker_name} · {row.work_date} · {row.start || "—"}–{row.end || "—"} · {statusLabel(row.status)} · {row.review === "phu_quyet" ? "Phủ quyết" : "Đồng ý"}</span>
              {canVeto ? (
                <button type="button" className="btn btn-secondary min-h-12 w-full" disabled={busy} onClick={() => void onVeto({ attendance_id: row.attendance_id || row.id, review: row.review === "phu_quyet" ? "dong_y" : "phu_quyet" })}>
                  {row.review === "phu_quyet" ? "Đồng ý lại" : "Phủ quyết"}
                </button>
              ) : null}
            </div>
            {row.note ? <p className="text-slate-600">{row.note}</p> : null}
            {canEdit ? <EditDay row={row} busy={busy} onSave={onVeto} /> : null}
          </li>
        ))}
      </ul>
    </>
  );
}

function EditDay({ row, busy, onSave }: { row: Row; busy: boolean; onSave: (payload: Record<string, string>) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(row.start);
  const [end, setEnd] = useState(row.end);
  const [status, setStatus] = useState(row.status || "Nửa ngày");
  const [note, setNote] = useState(row.note || "");

  useEffect(() => {
    setStart(row.start);
    setEnd(row.end);
    setStatus(row.status || "Nửa ngày");
    setNote(row.note || "");
  }, [row.start, row.end, row.status, row.note]);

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

function labelOf(kind: string) {
  if (kind === "vao") return "Vào ca";
  if (kind === "tan") return "Tan ca";
  if (kind === "tang_ca_vao") return "Tăng ca vào";
  return "Kết thúc tăng ca";
}
