"use client";

import { useEffect, useMemo, useState } from "react";
import { todayInHoChiMinh } from "@/lib/construction/rules";

type Punch = { id: string; kind: string; at: string; review: string; gpsLabel?: string; gpsFlag?: string; gpsMeters?: number | null };
type Row = {
  id: string;
  group: "nhan_vien" | "cong_nhan";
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
  review: string;
  punches: Punch[];
};
type Pack = {
  closed: boolean;
  canVeto: boolean;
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
      <div className="flex flex-wrap gap-2">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`btn min-h-11 ${tab === id ? "btn-primary" : "btn-secondary"}`}>{label}</button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-4">
        <input type="month" className="field" value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Tháng" />
        <select className="field" value={project} onChange={(event) => setProject(event.target.value)} aria-label="Nhà máy">
          <option value="">Mọi nhà máy</option>
          {(pack?.projects || []).map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}
        </select>
        <input className="field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tên" aria-label="Tìm tên" />
        <select className="field" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Tình trạng">
          <option value="">Mọi tình trạng</option>
          <option value="thieu">Thiếu chấm</option>
          <option value="tang_ca">Có tăng ca</option>
          <option value="phu_quyet">Có phủ quyết</option>
          {pack?.seeGps ? <option value="lech">Lệch hoặc nghi ảo</option> : null}
        </select>
      </div>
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
        <button type="button" className="btn btn-primary min-h-11" disabled={busy} onClick={() => void closeMonth()}>Chốt tháng</button>
      )}
      {tab === "tong" ? <DayTable rows={rows} seeGps={Boolean(pack?.seeGps)} /> : null}
      {tab === "nhan_vien" ? <StaffTable rows={staffRows} seeGps={Boolean(pack?.seeGps)} canVeto={Boolean(pack?.canVeto) && !pack?.closed} busy={busy} onVeto={veto} /> : null}
      {tab === "cong_nhan" ? <WorkerTable rows={workerRows} canVeto={Boolean(pack?.canVeto) && !pack?.closed} busy={busy} onVeto={veto} /> : null}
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

function DayTable({ rows, seeGps }: { rows: Row[]; seeGps: boolean }) {
  if (!rows.length) return <p className="text-sm text-slate-500">Tháng này chưa có dòng chấm.</p>;
  return (
    <ul className="list-rows space-y-2">
      {rows.map((row) => (
        <li key={row.id} className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
          <p className="font-semibold text-slate-950">{row.worker_name} · {row.work_date}</p>
          <p className="text-slate-600">{row.project_name} · {row.group === "nhan_vien" ? "Nhân viên" : "Công nhân"} · {row.start || "—"}–{row.end || "—"}{row.ot_minutes ? ` · tăng ca ${Math.round((row.ot_minutes / 60) * 10) / 10} giờ` : ""}{row.review !== "dong_y" ? " · Phủ quyết" : ""}</p>
          {seeGps && row.punches.length ? <p className="text-slate-600">{row.punches.map((punch) => punch.gpsLabel).filter(Boolean).join(" · ")}</p> : null}
        </li>
      ))}
    </ul>
  );
}

function StaffTable({ rows, seeGps, canVeto, busy, onVeto }: { rows: Row[]; seeGps: boolean; canVeto: boolean; busy: boolean; onVeto: (payload: Record<string, string>) => Promise<void> }) {
  if (!rows.length) return <p className="text-sm text-slate-500">Chưa có nhân viên tự chấm trong tháng này.</p>;
  return (
    <ul className="list-rows space-y-2">
      {rows.map((row) => (
        <li key={row.id} className="space-y-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200">
          <p className="text-sm font-semibold text-slate-950">{row.worker_name} · {row.work_date} · {row.project_name}</p>
          {row.punches.map((punch) => (
            <div key={punch.id} className="flex flex-wrap items-center gap-2 text-sm">
              <span>{labelOf(punch.kind)} {punch.at}</span>
              <span>{punch.review === "phu_quyet" ? "Phủ quyết" : "Đồng ý"}</span>
              {seeGps ? <span className="text-slate-600">{punch.gpsLabel || "Thiếu vị trí"}</span> : null}
              {canVeto ? (
                <button type="button" className="btn btn-secondary min-h-11 px-3" disabled={busy} onClick={() => void onVeto({ punch_id: punch.id, review: punch.review === "phu_quyet" ? "dong_y" : "phu_quyet" })}>
                  {punch.review === "phu_quyet" ? "Đồng ý lại" : "Phủ quyết"}
                </button>
              ) : null}
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}

function WorkerTable({ rows, canVeto, busy, onVeto }: { rows: Row[]; canVeto: boolean; busy: boolean; onVeto: (payload: Record<string, string>) => Promise<void> }) {
  if (!rows.length) return <p className="text-sm text-slate-500">Chưa có công nhân được chấm trong tháng này.</p>;
  return (
    <ul className="list-rows space-y-2">
      {rows.map((row) => (
        <li key={row.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
          <span className="min-w-0 flex-1">{row.worker_name} · {row.work_date} · {row.start || "—"}–{row.end || "—"} · {row.review === "phu_quyet" ? "Phủ quyết" : "Đồng ý"}</span>
          {canVeto ? (
            <button type="button" className="btn btn-secondary min-h-11 px-3" disabled={busy} onClick={() => void onVeto({ attendance_id: row.id, review: row.review === "phu_quyet" ? "dong_y" : "phu_quyet" })}>
              {row.review === "phu_quyet" ? "Đồng ý lại" : "Phủ quyết"}
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function labelOf(kind: string) {
  if (kind === "vao") return "Vào ca";
  if (kind === "tan") return "Tan ca";
  if (kind === "tang_ca_vao") return "Tăng ca vào";
  return "Kết thúc tăng ca";
}
