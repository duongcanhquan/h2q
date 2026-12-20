"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { useCarryProject } from "@/lib/construction/use-carry-project";

type Project = { name: string; project_name?: string };
type Task = {
  id: string;
  code: string;
  subject: string;
  plannedStart: string | null;
  plannedEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  mark: "chua_len_kh" | "dung_han" | "tre" | "xong";
  lateDays: number;
  delayReason: string | null;
  recoveryNote: string | null;
};

const MARK: Record<Task["mark"], string> = {
  chua_len_kh: "Chưa lập kế hoạch",
  dung_han: "Đúng hạn",
  tre: "Trễ",
  xong: "Xong",
};

export function ScheduleBoard({ initialProject = "" }: { initialProject?: string }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState(initialProject);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [canPlan, setCanPlan] = useState(false);
  const [canActual, setCanActual] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  useCarryProject(project);

  const span = useMemo(() => {
    const starts = tasks.map((task) => task.plannedStart).filter((day): day is string => Boolean(day));
    const ends = tasks.map((task) => task.plannedEnd).filter((day): day is string => Boolean(day));
    if (!starts.length || !ends.length) return null;
    const min = starts.sort()[0];
    const max = ends.sort().at(-1) || min;
    const width = Math.max(1, Date.parse(`${max}T00:00:00Z`) - Date.parse(`${min}T00:00:00Z`));
    return { min, width };
  }, [tasks]);

  async function loadProjects() {
    const [list, session] = await Promise.all([
      getJson("/api/projects?all=1&lite=1"),
      getJson("/api/auth/session"),
    ]);
    const body = (list.body || {}) as { message?: string; projects?: Project[] };
    if (!list.ok) throw new ApiError(body.message || "Không tải được công trình.", list.status);
    const rows = body.projects || [];
    const sessionBody = (session.body || {}) as { app_role?: string; duties?: string[] };
    const duties = Array.isArray(sessionBody.duties) ? sessionBody.duties : [];
    const plan = sessionBody.app_role === "admin" || duties.includes("quan_ly");
    setProjects(rows);
    setCanPlan(plan);
    setCanActual(plan || duties.includes("thi_cong"));
    setProject((current) => (rows.some((row) => row.name === current) ? current : rows[0]?.name || ""));
  }

  async function loadTasks(code: string) {
    if (!code) {
      setTasks([]);
      return;
    }
    const res = await getJson(`/api/projects/${encodeURIComponent(code)}/schedule`, true);
    const body = (res.body || {}) as { message?: string; tasks?: Task[] };
    if (!res.ok) throw new ApiError(body.message || "Không tải được tiến độ.", res.status);
    setTasks(body.tasks || []);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadProjects()
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được công trình."))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!project) return;
    const timer = window.setTimeout(() => {
      loadTasks(project).catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được tiến độ."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [project]);

  function edit(id: string, patch: Partial<Task>) {
    setTasks((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  async function save(task: Task) {
    if (!window.confirm(`Lưu tiến độ ${task.subject || "hạng mục này"}?`)) return;
    setBusyId(task.id);
    setError("");
    const res = await fetch(`/api/projects/${encodeURIComponent(project)}/schedule`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        taskId: task.id,
        plannedStart: task.plannedStart || "",
        plannedEnd: task.plannedEnd || "",
        actualStart: task.actualStart || "",
        actualEnd: task.actualEnd || "",
        delayReason: task.delayReason || "",
        recoveryNote: task.recoveryNote || "",
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    setBusyId("");
    if (!res.ok) return setError(data.message || "Không lưu được tiến độ.");
    invalidate(`/api/projects/${encodeURIComponent(project)}/schedule`);
    await loadTasks(project);
  }

  return (
    <div className="space-y-4">
      <label className="block space-y-2">
        <span className="text-sm font-medium text-slate-700">Công trình</span>
        <select className="field" value={project} onChange={(event) => setProject(event.target.value)}>
          {projects.map((row) => (
            <option key={row.name} value={row.name}>
              {row.name} — {row.project_name || row.name}
            </option>
          ))}
        </select>
      </label>
      {error ? <ErrorBanner message={error} /> : null}
      {loading ? <p className="text-sm text-slate-600">Đang tải…</p> : null}
      <ul className="list-rows grid gap-3 lg:grid-cols-2">
        {tasks.map((task) => {
          const bar =
            span && task.plannedStart && task.plannedEnd
              ? {
                  left: ((Date.parse(`${task.plannedStart}T00:00:00Z`) - Date.parse(`${span.min}T00:00:00Z`)) / span.width) * 100,
                  width: Math.max(
                    4,
                    ((Date.parse(`${task.plannedEnd}T00:00:00Z`) - Date.parse(`${task.plannedStart}T00:00:00Z`)) / span.width) * 100,
                  ),
                }
              : null;
          return (
            <li key={task.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words font-bold text-slate-900">{task.subject}</p>
                  <p className="text-sm text-slate-500">{task.code}</p>
                </div>
                <span className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-bold ${task.mark === "tre" ? "bg-red-100 text-red-800" : "bg-slate-100 text-slate-700"}`}>
                  {MARK[task.mark]}
                  {task.mark === "tre" ? ` ${task.lateDays} ngày` : ""}
                </span>
              </div>
              {bar ? (
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-2 rounded-full ${task.mark === "tre" ? "bg-red-500" : "bg-blue-600"}`}
                    style={{ marginLeft: `${bar.left}%`, width: `${bar.width}%` }}
                  />
                </div>
              ) : null}
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <DateField label="Bắt đầu kế hoạch" value={task.plannedStart} disabled={!canPlan} onChange={(value) => edit(task.id, { plannedStart: value })} />
                <DateField label="Kết thúc kế hoạch" value={task.plannedEnd} disabled={!canPlan} onChange={(value) => edit(task.id, { plannedEnd: value })} />
                <DateField label="Bắt đầu thực tế" value={task.actualStart} disabled={!canActual} onChange={(value) => edit(task.id, { actualStart: value })} />
                <DateField label="Kết thúc thực tế" value={task.actualEnd} disabled={!canActual} onChange={(value) => edit(task.id, { actualEnd: value })} />
                <input className="field" placeholder="Lý do trễ, nếu trễ" disabled={!canActual} value={task.delayReason || ""} onChange={(event) => edit(task.id, { delayReason: event.target.value })} />
                <input className="field" placeholder="Biện pháp khắc phục" disabled={!canActual} value={task.recoveryNote || ""} onChange={(event) => edit(task.id, { recoveryNote: event.target.value })} />
              </div>
              {canActual ? (
                <button type="button" className="btn btn-primary mt-3" disabled={busyId === task.id} onClick={() => void save(task)}>
                  {busyId === task.id ? <Loader2 className="size-4 animate-spin" /> : null}
                  Lưu tiến độ
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {!loading && project && tasks.length === 0 ? <p className="text-sm text-slate-600">Công trình chưa có hạng mục.</p> : null}
    </div>
  );
}

function DateField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string | null;
  disabled: boolean;
  onChange: (value: string | null) => void;
}) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium text-slate-700">{label}</span>
      <input className="field" type="date" disabled={disabled} value={value || ""} onChange={(event) => onChange(event.target.value || null)} />
    </label>
  );
}
