"use client";

import { useEffect, useState } from "react";
import { todayInHoChiMinh } from "@/lib/construction/rules";

type Worker = { id: string; full_name: string; role_title: string | null; role?: string };
type Line = {
  id: string;
  worker_id: string;
  worker_name: string;
  role_title: string;
  work_date: string;
  status: string;
  start_time: string;
  end_time: string;
  workedHours: number;
  checked_at: string | null;
};

export function TimeBoard({ projectCode }: { projectCode: string }) {
  const today = todayInHoChiMinh();
  const [project, setProject] = useState(projectCode);
  const [day, setDay] = useState(today);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [onSite, setOnSite] = useState<string[]>([]);
  const [rows, setRows] = useState<Line[]>([]);
  const [canCheck, setCanCheck] = useState(false);
  const [assigned, setAssigned] = useState(false);
  const [nameQuery, setNameQuery] = useState("");
  const [start, setStart] = useState("07:30");
  const [end, setEnd] = useState("17:00");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(code = project, period = day.slice(0, 7)) {
    if (!code) return;
    const response = await fetch(`/api/attendance?project=${encodeURIComponent(code)}&month=${period}`, { credentials: "include" });
    const body = await response.json();
    if (!response.ok) {
      setMessage(body.message || "Không tải được chấm công.");
      return;
    }
    setRows(body.rows || []);
    setWorkers(body.workers || []);
    setOnSite(body.on_site || []);
    setAssigned(Boolean(body.assigned));
    setCanCheck(Boolean(body.canCheck));
    setMessage("");
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setProject(projectCode);
      if (projectCode) void load(projectCode, today.slice(0, 7));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [projectCode, today]);

  const pool = assigned ? workers.filter((worker) => onSite.includes(worker.id)) : onSite.length ? workers.filter((worker) => onSite.includes(worker.id)) : workers;
  const needle = nameQuery.trim().toLocaleLowerCase("vi");
  const shown = pool
    .filter((worker) => !needle || worker.full_name.toLocaleLowerCase("vi").includes(needle))
    .sort((a, b) => Number((b.role || "") === "ky_su") - Number((a.role || "") === "ky_su") || a.full_name.localeCompare(b.full_name, "vi"));
  const todayRows = rows.filter((row) => row.work_date === day);
  const byWorker = new Map<string, Line[]>();
  for (const row of todayRows) byWorker.set(row.worker_id, [...(byWorker.get(row.worker_id) || []), row]);

  async function save(workerId: string, status: "Có mặt" | "Vắng") {
    if (!project || !workerId) {
      setMessage("Chọn công trình và người.");
      return;
    }
    setBusy(true);
    const response = await fetch("/api/attendance", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        project_code: project,
        worker_id: workerId,
        work_date: day,
        start_time: start,
        end_time: end,
        status,
      }),
    });
    const body = await response.json();
    if (!response.ok) {
      setBusy(false);
      setMessage(body.message || "Không lưu được.");
      return;
    }
    const worker = workers.find((item) => item.id === workerId);
    setRows((current) => [
      ...current.filter((row) => !(row.worker_id === workerId && row.work_date === day && (status === "Vắng" || (row.start_time === start && row.end_time === end) || row.status === "Vắng"))),
      {
        id: `${workerId}-${day}-${start}`,
        worker_id: workerId,
        worker_name: worker?.full_name || "",
        role_title: worker?.role_title || "",
        work_date: day,
        status,
        start_time: status === "Vắng" ? "" : start,
        end_time: status === "Vắng" ? "" : end,
        workedHours: 0,
        checked_at: null,
      },
    ]);
    setBusy(false);
    setMessage("");
    void load(project, day.slice(0, 7));
  }

  async function confirm(id: string) {
    if (!window.confirm("Xác nhận giờ này?")) return;
    setBusy(true);
    const response = await fetch("/api/attendance", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "check", id }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không xác nhận được.");
      return;
    }
    await load();
  }

  return (
    <div className="space-y-3">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {!project ? <p className="text-sm text-slate-600">Bấm chữ Công trình ở mép phải để chọn công trình.</p> : (
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_9rem_9rem]">
                <input className="field" value={nameQuery} onChange={(event) => setNameQuery(event.target.value)} placeholder="Gõ tên người" aria-label="Gõ tên người" />
                <input type="date" value={day} onChange={(event) => { const next = event.target.value; setDay(next); if (next.slice(0, 7) !== day.slice(0, 7)) void load(project, next.slice(0, 7)); }} className="field" aria-label="Ngày công" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="time" value={start} onChange={(event) => setStart(event.target.value)} className="field" aria-label="Giờ vào" />
                  <input type="time" value={end} onChange={(event) => setEnd(event.target.value)} className="field" aria-label="Giờ ra" />
                </div>
              </div>
              {shown.length === 0 ? <p className="text-sm text-slate-500">{needle ? "Không thấy tên này trong công trình." : "Chưa gán nhân công hoặc kỹ sư quản lý cho công trình này."}</p> : null}
              <ul className="space-y-2">
                {shown.map((worker) => {
                  const shifts = byWorker.get(worker.id) || [];
                  const hours = Math.round(shifts.reduce((sum, row) => sum + row.workedHours, 0) * 10) / 10;
                  const label = worker.role === "ky_su" ? "Kỹ sư quản lý" : worker.role_title || "Nhân công";
                  return (
                    <li key={worker.id} className="flex flex-col gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200 sm:flex-row sm:items-center">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-950">{worker.full_name}</span>
                        <span className="block text-xs text-slate-500">{label}{hours ? ` · ${hours} giờ` : ""}{shifts.length ? ` · ${shifts.map((row) => row.status === "Vắng" ? "Vắng" : `${row.start_time}–${row.end_time}`).join(", ")}` : ""}</span>
                        {canCheck ? shifts.filter((row) => row.status !== "Vắng" && !row.checked_at).map((row) => (
                          <button key={row.id} type="button" className="mt-1 mr-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#9A3412]" onClick={() => void confirm(row.id)}>Xác nhận {row.start_time}</button>
                        )) : null}
                      </span>
                      <span className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                        <button type="button" disabled={busy} onClick={() => void save(worker.id, "Có mặt")} className="btn btn-primary min-h-11 px-3 text-sm">Có mặt</button>
                        <button type="button" disabled={busy} onClick={() => void save(worker.id, "Vắng")} className="btn btn-secondary min-h-11 px-3 text-sm">Vắng</button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
      )}
    </div>
  );
}
