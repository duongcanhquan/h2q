"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { getJson, invalidateAfterMutation } from "@/lib/api/cache";
import { finishedTooOld, projectShelfRank, todayInHoChiMinh } from "@/lib/construction/rules";
import { noteOffered, noteRequired, shiftCredit } from "@/lib/construction/staff-clock";
import { foldSearch } from "@/lib/construction/supplier-catalog";
import { rowWash } from "@/lib/construction/list-tone";
import { askConfirm } from "@/components/ui/ConfirmHost";

type Project = {
  code: string;
  name: string;
  customer: string;
  phase: string;
  phaseLabel: string;
  end: string | null;
};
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
  note?: string | null;
  workedHours: number;
  checked_at: string | null;
};

export function TimeBoard({ projectCode }: { projectCode: string }) {
  const today = todayInHoChiMinh();
  const [projects, setProjects] = useState<Project[]>([]);
  const [customer, setCustomer] = useState("");
  const [project, setProject] = useState(projectCode);
  const [query, setQuery] = useState("");
  const [day, setDay] = useState(today);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [onSite, setOnSite] = useState<string[]>([]);
  const [rows, setRows] = useState<Line[]>([]);
  const [canCheck, setCanCheck] = useState(false);
  const [assigned, setAssigned] = useState(false);
  const [nameQuery, setNameQuery] = useState("");
  const [start, setStart] = useState("07:30");
  const [end, setEnd] = useState("17:00");
  const [note, setNote] = useState("");
  const [editHours, setEditHours] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(code = project, period = day.slice(0, 7), force = false) {
    if (!code) return;
    const entry = await getJson(`/api/attendance?project=${encodeURIComponent(code)}&month=${period}`, force);
    const body = (entry.body || {}) as { message?: string; rows?: Line[]; workers?: Worker[]; on_site?: string[]; assigned?: boolean; canCheck?: boolean };
    if (!entry.ok) {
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
    void getJson("/api/projects?all=1&lite=1").then((entry) => {
      const body = (entry.body || {}) as { projects?: { name: string; project_name?: string; customer?: string | null; phase_code?: string; phase_label?: string; status?: string; expected_end_date?: string | null }[] };
      const list = (body.projects || []).map((item) => ({
        code: item.name,
        name: item.project_name || item.name,
        customer: item.customer?.trim() || "Chưa gắn khách hàng",
        phase: item.phase_code || "",
        phaseLabel: item.phase_label || item.status || "",
        end: item.expected_end_date || null,
      }));
      setProjects(list);
      if (projectCode) {
        const found = list.find((item) => item.code === projectCode);
        if (found) setCustomer(found.customer);
      }
    }).catch(() => undefined);
    if (projectCode) {
      setProject(projectCode);
      void load(projectCode, today.slice(0, 7));
    }
  }, [projectCode, today]);

  const visible = useMemo(() => {
    const text = foldSearch(query);
    return projects.filter((item) => {
      if (!text && item.code !== project && finishedTooOld(item.phase, item.end, today)) return false;
      if (!text) return true;
      return foldSearch(`${item.name} ${item.code} ${item.customer}`).includes(text);
    });
  }, [projects, query, today, project]);

  const customers = useMemo(() => {
    const map = new Map<string, Project[]>();
    for (const item of visible) map.set(item.customer, [...(map.get(item.customer) || []), item]);
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], "vi"));
  }, [visible]);

  const sites = customers.find(([name]) => name === customer)?.[1] || [];
  const grouped = [...sites].sort((a, b) => projectShelfRank(a.phase) - projectShelfRank(b.phase) || a.name.localeCompare(b.name, "vi"));
  const pool = assigned ? workers.filter((worker) => onSite.includes(worker.id)) : onSite.length ? workers.filter((worker) => onSite.includes(worker.id)) : workers;
  const needle = foldSearch(nameQuery);
  const shown = pool
    .filter((worker) => !needle || foldSearch(worker.full_name).includes(needle))
    .sort((a, b) => Number((b.role || "") === "ky_su") - Number((a.role || "") === "ky_su") || a.full_name.localeCompare(b.full_name, "vi"));
  const todayRows = rows.filter((row) => row.work_date === day);
  const byWorker = new Map<string, Line[]>();
  for (const row of todayRows) byWorker.set(row.worker_id, [...(byWorker.get(row.worker_id) || []), row]);

  function chooseCustomer(name: string) {
    setCustomer(name);
    const list = customers.find(([key]) => key === name)?.[1] || [];
    if (list.length === 1) {
      chooseProject(list[0].code);
      return;
    }
    if (!list.some((item) => item.code === project)) setProject("");
  }

  function chooseProject(code: string) {
    setProject(code);
    setNameQuery("");
    void load(code, day.slice(0, 7));
  }

  async function save(workerId: string, status: "Có mặt" | "Vắng") {
    if (!project || !workerId) {
      setMessage("Chọn công trình và người.");
      return;
    }
    if (status !== "Vắng" && noteRequired(end) && !note.trim()) {
      setMessage("Tan ca trước 16:30 cần ghi chú.");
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
        note: note.trim(),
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
        status: status === "Vắng" ? "Vắng" : shiftCredit({ start, end }),
        start_time: status === "Vắng" ? "" : start,
        end_time: status === "Vắng" ? "" : end,
        note: note.trim(),
        workedHours: 0,
        checked_at: null,
      },
    ]);
    setBusy(false);
    setMessage("");
    invalidateAfterMutation("/api/attendance");
    void load(project, day.slice(0, 7), true);
  }

  async function confirm(id: string) {
    if (!(await askConfirm("Xác nhận giờ này?"))) return;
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
    invalidateAfterMutation("/api/attendance");
    await load(project, day.slice(0, 7), true);
  }

  return (
    <div className="space-y-3">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {customer ? (
        <button type="button" className="flex min-h-12 w-full items-center justify-between rounded-2xl bg-white px-4 text-left ring-1 ring-slate-200 lg:hidden" onClick={() => { if (project) setProject(""); else setCustomer(""); }}>
          <span className="text-sm font-semibold text-slate-950">{customer}{project ? ` · ${projects.find((item) => item.code === project)?.name || ""}` : ""}</span>
          <span className="text-sm font-semibold text-[#9A3412]">{project ? "Đổi công trình" : "Đổi khách"}</span>
        </button>
      ) : (
        <label className="block rounded-2xl bg-white p-3 ring-1 ring-slate-200">
          <span className="field-label">Tìm khách hoặc công trình</span>
          <span className="mt-1 flex items-center gap-2">
            <Search className="size-5 shrink-0 text-slate-500" aria-hidden />
            <input className="min-h-12 w-full bg-transparent text-base outline-none" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Gõ tên khách hoặc công trình" aria-label="Tìm công trình" />
          </span>
        </label>
      )}
      <div className="flex w-full min-w-0 flex-col gap-3 lg:flex-row lg:items-stretch lg:overflow-x-auto lg:pb-2">
        <Column title="Khách hàng" className={`w-full min-w-0 lg:w-[16rem] lg:shrink-0 ${customer ? "max-lg:hidden" : ""}`}>
          {customers.map(([name, list], index) => (
            <button key={name} type="button" aria-pressed={customer === name} onClick={() => chooseCustomer(name)} className={`mx-2 my-1 flex min-h-12 w-[calc(100%-1rem)] items-start gap-2 rounded-xl px-3 py-2 text-left text-sm ring-1 ring-slate-200 ${customer === name ? "bg-[#EA580C] font-semibold text-[#111111]" : `${rowWash(index)} text-slate-900`}`}>
              <span className="min-w-0 flex-1 break-words">{name}</span>
              <span className={`shrink-0 text-xs ${customer === name ? "text-[#111111]" : "text-slate-500"}`}>{list.length}</span>
            </button>
          ))}
        </Column>
        {customer ? (
          <Column title="Công trình" className={`w-full min-w-0 lg:w-[18rem] lg:shrink-0 ${project ? "max-lg:hidden" : ""}`} compact={Boolean(project)}>
            {grouped.map((item, index) => (
              <button key={item.code} type="button" aria-pressed={project === item.code} onClick={() => chooseProject(item.code)} className={`mx-2 my-1 flex min-h-12 w-[calc(100%-1rem)] items-start rounded-xl px-3 py-2 text-left ring-1 ring-slate-200 ${project === item.code ? "bg-[#EA580C] text-[#111111]" : `${rowWash(index)} text-slate-900`}`}>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold break-words">{item.name}</span>
                  <span className="mt-0.5 block text-xs opacity-80">{item.phaseLabel}</span>
                </span>
              </button>
            ))}
          </Column>
        ) : null}
        {project ? (
          <Column title="Chấm công" className="w-full min-w-0 lg:w-0 lg:min-w-[22rem] lg:flex-1">
            <div className="space-y-3 p-3">
              <label className="block">
                <span className="field-label">Tìm người</span>
                <input className="field mt-1 min-h-12 text-base" value={nameQuery} onChange={(event) => setNameQuery(event.target.value)} placeholder="Gõ tên người" aria-label="Gõ tên người" />
              </label>
              <button type="button" className="flex min-h-12 w-full items-center justify-between rounded-xl bg-slate-50 px-3 text-left" onClick={() => setEditHours((open) => !open)}>
                <span className="text-sm text-slate-700">{day} · {start}–{end}</span>
                <span className="text-sm font-semibold text-[#9A3412]">{editHours ? "Xong" : "Sửa giờ"}</span>
              </button>
              <div className="grid gap-2">
                {[
                  ["17:00", "Đủ ca 17:00"],
                  ["16:00", "Về sớm 16:00"],
                  ["11:30", "Hết sáng 11:30"],
                ].map(([hm, label]) => (
                  <button key={hm} type="button" className={`btn min-h-12 ${end === hm ? "btn-primary" : "btn-secondary"}`} onClick={() => setEnd(hm)}>{label}</button>
                ))}
              </div>
              {editHours ? (
                <div className="grid gap-2 sm:grid-cols-3">
                  <label className="block">
                    <span className="field-label">Ngày công</span>
                    <input type="date" value={day} onChange={(event) => { const next = event.target.value; setDay(next); if (next.slice(0, 7) !== day.slice(0, 7)) void load(project, next.slice(0, 7)); }} className="field mt-1 min-h-12" aria-label="Ngày công" />
                  </label>
                  <label className="block">
                    <span className="field-label">Giờ vào</span>
                    <input type="time" value={start} onChange={(event) => setStart(event.target.value)} className="field mt-1 min-h-12" aria-label="Giờ vào" />
                  </label>
                  <label className="block">
                    <span className="field-label">Giờ ra</span>
                    <input type="time" value={end} onChange={(event) => setEnd(event.target.value)} className="field mt-1 min-h-12" aria-label="Giờ ra" />
                  </label>
                </div>
              ) : null}
              {noteOffered(end) ? (
                <label className="block">
                  <span className="field-label">Ghi chú tan ca{noteRequired(end) ? " (bắt buộc)" : ""}</span>
                  <textarea className="field mt-1 min-h-16 text-base" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Việc nhà, việc gấp hoặc lý do về sớm" aria-label="Ghi chú tan ca" />
                </label>
              ) : null}
              {shown.length === 0 ? <p className="text-sm text-slate-500">{needle ? "Không thấy tên này trong công trình." : "Chưa gán nhân công hoặc kỹ sư quản lý cho công trình này."}</p> : null}
              <ul className="list-rows space-y-2">
                {shown.map((worker) => {
                  const shifts = byWorker.get(worker.id) || [];
                  const hours = Math.round(shifts.reduce((sum, row) => sum + row.workedHours, 0) * 10) / 10;
                  const label = worker.role === "ky_su" ? "Kỹ sư quản lý" : worker.role_title || "Nhân công";
                  return (
                    <li key={worker.id} className="flex flex-col gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200 sm:flex-row sm:items-center">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-950">{worker.full_name}</span>
                        <span className="block text-xs text-slate-500">{label}{hours ? ` · ${hours} giờ` : ""}{shifts.length ? ` · ${shifts.map((row) => row.status === "Vắng" ? "Vắng" : `${row.start_time}–${row.end_time}${row.status === "Nửa ngày" ? " · nửa ca" : ""}`).join(", ")}` : ""}</span>
                        {canCheck ? shifts.filter((row) => row.status !== "Vắng" && !row.checked_at).map((row) => (
                          <button key={row.id} type="button" className="btn btn-secondary mt-2 min-h-12 w-full" onClick={() => void confirm(row.id)}>Xác nhận {row.start_time}</button>
                        )) : null}
                      </span>
                      <span className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                        <button type="button" disabled={busy} onClick={() => void save(worker.id, "Có mặt")} className="btn btn-primary min-h-12 px-3 text-sm">Có mặt</button>
                        <button type="button" disabled={busy} onClick={() => void save(worker.id, "Vắng")} className="btn btn-secondary min-h-12 px-3 text-sm">Vắng</button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </Column>
        ) : null}
      </div>
    </div>
  );
}

function Column({ title, className, compact = false, children }: { title: string; className: string; compact?: boolean; children: ReactNode }) {
  return (
    <section className={`glass-card flex flex-col overflow-hidden lg:max-h-[calc(100dvh-13rem)] ${className}`}>
      <h2 className="section-title border-b border-white/70 px-3 py-2">{title}</h2>
      <div className={`min-h-0 flex-1 overflow-y-auto ${compact ? "max-lg:max-h-64" : ""}`}>{children}</div>
    </section>
  );
}
