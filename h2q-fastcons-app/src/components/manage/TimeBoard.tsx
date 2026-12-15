"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { getJson } from "@/lib/api/cache";
import { finishedTooOld, projectShelfRank, todayInHoChiMinh } from "@/lib/construction/rules";

type Project = {
  code: string;
  name: string;
  customer: string;
  phase: string;
  phaseLabel: string;
  end: string | null;
};
type Worker = { id: string; full_name: string; role_title: string | null };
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
  const [projects, setProjects] = useState<Project[]>([]);
  const [customer, setCustomer] = useState("");
  const [project, setProject] = useState(projectCode);
  const [query, setQuery] = useState("");
  const [day, setDay] = useState(today);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [onSite, setOnSite] = useState<string[]>([]);
  const [rows, setRows] = useState<Line[]>([]);
  const [canCheck, setCanCheck] = useState(false);
  const [person, setPerson] = useState("");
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
    setCanCheck(Boolean(body.canCheck));
    setMessage("");
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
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
      if (projectCode) void load(projectCode, today.slice(0, 7));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [projectCode, today]);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    return projects.filter((item) => {
      if (!text && item.code !== project && finishedTooOld(item.phase, item.end, today)) return false;
      if (!text) return true;
      return `${item.name} ${item.code} ${item.customer}`.toLowerCase().includes(text);
    });
  }, [projects, query, today, project]);

  const customers = useMemo(() => {
    const map = new Map<string, Project[]>();
    for (const item of visible) map.set(item.customer, [...(map.get(item.customer) || []), item]);
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], "vi"));
  }, [visible]);

  const sites = customers.find(([name]) => name === customer)?.[1] || [];
  const grouped = [...sites].sort((a, b) => projectShelfRank(a.phase) - projectShelfRank(b.phase) || a.name.localeCompare(b.name, "vi"));
  const shown = onSite.length ? workers.filter((worker) => onSite.includes(worker.id)) : workers;
  const todayRows = rows.filter((row) => row.work_date === day);
  const byWorker = new Map<string, Line[]>();
  for (const row of todayRows) byWorker.set(row.worker_id, [...(byWorker.get(row.worker_id) || []), row]);

  function chooseCustomer(name: string) {
    setCustomer(name);
    const list = customers.find(([key]) => key === name)?.[1] || [];
    if (!list.some((item) => item.code === project)) setProject("");
  }

  function chooseProject(code: string) {
    setProject(code);
    setPerson("");
    void load(code, day.slice(0, 7));
  }

  async function save(status: "Có mặt" | "Vắng") {
    if (!project || !person) {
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
        worker_id: person,
        work_date: day,
        start_time: start,
        end_time: end,
        status,
      }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không lưu được.");
      return;
    }
    await load(project, day.slice(0, 7));
  }

  async function confirm(id: string) {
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
      <label className="flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200">
        <Search className="size-4 shrink-0 text-slate-500" aria-hidden />
        <input className="min-h-11 w-full bg-transparent text-sm outline-none" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm khách hoặc công trình" aria-label="Tìm công trình" />
      </label>
      <div className="flex gap-3 overflow-x-auto pb-2">
        <Column title="Khách hàng">
          {customers.map(([name, list]) => (
            <button key={name} type="button" aria-pressed={customer === name} onClick={() => chooseCustomer(name)} className={`flex min-h-11 w-full items-center px-3 text-left text-sm ${customer === name ? "bg-[#EA580C] font-semibold text-[#111111]" : "text-slate-900"}`}>
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <span className="ml-2 text-xs text-slate-500">{list.length}</span>
            </button>
          ))}
        </Column>
        {customer ? (
          <Column title="Công trình">
            {grouped.map((item) => (
              <button key={item.code} type="button" aria-pressed={project === item.code} onClick={() => chooseProject(item.code)} className={`flex min-h-11 w-full items-start px-3 py-2 text-left ${project === item.code ? "bg-[#EA580C] text-[#111111]" : "text-slate-900"}`}>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold break-words">{item.name}</span>
                  <span className="mt-0.5 block text-xs opacity-80">{item.phaseLabel}</span>
                </span>
              </button>
            ))}
          </Column>
        ) : null}
        {project ? (
          <Column title="Chấm công" wide>
            <div className="space-y-3 p-3">
              <input type="date" value={day} onChange={(event) => { const next = event.target.value; setDay(next); if (next.slice(0, 7) !== day.slice(0, 7)) void load(project, next.slice(0, 7)); }} className="field" aria-label="Ngày công" />
              {shown.length === 0 ? <p className="text-sm text-slate-500">Chưa có người trong đội công trình này.</p> : null}
              {shown.map((worker) => {
                const shifts = byWorker.get(worker.id) || [];
                const hours = Math.round(shifts.reduce((sum, row) => sum + row.workedHours, 0) * 10) / 10;
                const extra = Math.max(0, Math.round((hours - 8) * 10) / 10);
                const on = person === worker.id;
                return (
                  <div key={worker.id} role="button" tabIndex={0} aria-pressed={on} onClick={() => setPerson(worker.id)} onKeyDown={(event) => { if (event.key === "Enter") setPerson(worker.id); }} className={`block w-full rounded-xl px-3 py-2 text-left ring-1 ${on ? "bg-[#FFF7ED] ring-[#EA580C]" : "bg-white ring-slate-200"}`}>
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-950">{worker.full_name}</span>
                      <span className="text-xs text-slate-500">{hours ? `${hours} giờ${extra ? ` · thêm ${extra}` : ""}` : worker.role_title || ""}</span>
                    </span>
                    {shifts.length ? (
                      <span className="mt-1 block text-xs text-slate-600">
                        {shifts.map((row) => row.status === "Vắng" ? "Vắng" : `${row.start_time}–${row.end_time}`).join(" · ")}
                      </span>
                    ) : null}
                    {canCheck ? shifts.filter((row) => row.status !== "Vắng" && !row.checked_at).map((row) => (
                      <span key={row.id} className="mt-1 mr-2 inline-flex">
                        <span role="button" tabIndex={0} onClick={(event) => { event.stopPropagation(); void confirm(row.id); }} onKeyDown={(event) => { if (event.key === "Enter") { event.stopPropagation(); void confirm(row.id); } }} className="text-xs font-semibold text-[#9A3412]">Xác nhận {row.start_time}</span>
                      </span>
                    )) : null}
                  </div>
                );
              })}
              {workers.length > shown.length ? (
                <select value={person} onChange={(event) => setPerson(event.target.value)} className="field" aria-label="Thêm người">
                  <option value="">Thêm người khác</option>
                  {workers.filter((worker) => !shown.some((item) => item.id === worker.id)).map((worker) => (
                    <option key={worker.id} value={worker.id}>{worker.full_name}</option>
                  ))}
                </select>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={start} onChange={(event) => setStart(event.target.value)} className="field" aria-label="Giờ vào" />
                <input type="time" value={end} onChange={(event) => setEnd(event.target.value)} className="field" aria-label="Giờ ra" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={busy} onClick={() => void save("Có mặt")} className="btn btn-primary">Ghi ca</button>
                <button type="button" disabled={busy} onClick={() => void save("Vắng")} className="btn btn-secondary">Vắng</button>
              </div>
              <p className="text-xs text-slate-500">Một ngày ghi được nhiều ca. Giờ chạm nhau thì được, giờ chồng nhau thì không.</p>
            </div>
          </Column>
        ) : null}
      </div>
    </div>
  );
}

function Column({ title, wide, children }: { title: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className={`glass-card flex max-h-[calc(100dvh-13rem)] shrink-0 flex-col overflow-hidden ${wide ? "w-[min(24rem,88vw)]" : "w-[min(18rem,82vw)]"}`}>
      <h2 className="border-b border-white/70 px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">{title}</h2>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </section>
  );
}
