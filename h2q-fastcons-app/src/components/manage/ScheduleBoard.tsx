"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { useCarryProject } from "@/lib/construction/use-carry-project";
import { ChoiceButtons } from "@/components/ui/ChoiceButtons";
import { askConfirm } from "@/components/ui/ConfirmHost";

type Project = { name: string; project_name?: string };
type Task = {
  id: string;
  code: string;
  subject: string;
  parentId: string | null;
  isGroup: boolean;
  visualGroup: boolean;
  depth: number;
  plannedStart: string | null;
  plannedEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  days: number | null;
  mark: "chua_len_kh" | "dung_han" | "tre" | "xong";
  lateDays: number;
  delayReason: string | null;
  recoveryNote: string | null;
  arrowStart: string | null;
  arrowEnd: string | null;
  arrowColor: string | null;
  incomplete: boolean;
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
  const [saved, setSaved] = useState<Task[]>([]);
  const [days, setDays] = useState<string[]>([]);
  const [canPlan, setCanPlan] = useState(false);
  const [canActual, setCanActual] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState("");
  const [adding, setAdding] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newParent, setNewParent] = useState("");
  const [tasksReady, setTasksReady] = useState(false);
  const [overflow, setOverflow] = useState<string[]>([]);
  const loadToken = useRef(0);
  const shownProject = useRef(project);
  shownProject.current = project;
  useCarryProject(project);

  const current = projects.find((row) => row.name === project);
  const today = todayHoChiMinh();
  const months = useMemo(() => monthGroups(days), [days]);
  const dirty = tasks.filter((task) => {
    const before = saved.find((row) => row.id === task.id);
    if (!before) return true;
    return (
      task.plannedStart !== before.plannedStart ||
      task.plannedEnd !== before.plannedEnd ||
      task.actualStart !== before.actualStart ||
      task.actualEnd !== before.actualEnd ||
      (task.delayReason || "") !== (before.delayReason || "") ||
      (task.recoveryNote || "") !== (before.recoveryNote || "")
    );
  });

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
    const plan = sessionBody.app_role === "superadmin" || duties.includes("quan_ly");
    setProjects(rows);
    setCanPlan(plan);
    setCanActual(plan || duties.includes("thi_cong"));
    setProject((value) => (rows.some((row) => row.name === value) ? value : rows[0]?.name || ""));
  }

  async function loadTasks(code: string, token = loadToken.current) {
    if (!code) {
      setTasks([]);
      setSaved([]);
      setDays([]);
      setOverflow([]);
      setTasksReady(true);
      return;
    }
    const res = await getJson(`/api/projects/${encodeURIComponent(code)}/schedule`, true);
    if (token !== loadToken.current || code !== shownProject.current) return;
    const body = (res.body || {}) as { message?: string; tasks?: Task[]; days?: string[]; overflow?: string[] };
    if (!res.ok) throw new ApiError(body.message || "Không tải được tiến độ.", res.status);
    const rows = body.tasks || [];
    setTasks(rows);
    setSaved(rows);
    setDays(body.days || []);
    setOverflow(body.overflow || []);
    setTasksReady(true);
  }

  useEffect(() => {
    loadProjects()
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được công trình."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const token = ++loadToken.current;
    setTasks([]);
    setSaved([]);
    setDays([]);
    setOverflow([]);
    setOpenId("");
    setNotice("");
    setError("");
    setNewParent("");
    setTasksReady(false);
    if (!project) {
      setTasksReady(true);
      return;
    }
    loadTasks(project, token).catch((err: unknown) => {
      if (token !== loadToken.current) return;
      setTasksReady(true);
      setError(err instanceof ApiError ? err.message : "Không tải được tiến độ.");
    });
  }, [project]);

  function edit(id: string, patch: Partial<Task>) {
    setNotice("");
    setTasks((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  async function save() {
    if (!dirty.length) return;
    if (!(await askConfirm("Lưu tiến độ các hạng mục đã sửa?"))) return;
    const code = project;
    const token = loadToken.current;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(code)}/schedule`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tasks: dirty.map((task) => ({
            taskId: task.id,
            plannedStart: task.plannedStart || "",
            plannedEnd: task.plannedEnd || "",
            actualStart: task.actualStart || "",
            actualEnd: task.actualEnd || "",
            delayReason: task.delayReason || "",
            recoveryNote: task.recoveryNote || "",
          })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        if (code === shownProject.current) setError(data.message || "Không lưu được tiến độ.");
        return;
      }
      invalidate(`/api/projects/${encodeURIComponent(code)}/schedule`);
      if (code !== shownProject.current || token !== loadToken.current) return;
      await loadTasks(project, token);
      if (code === shownProject.current) setNotice("Đã lưu tiến độ.");
    } catch {
      if (code === shownProject.current) setError("Không lưu được tiến độ.");
    } finally {
      setBusy(false);
    }
  }

  async function exportPdf() {
    if (!project) return;
    setError("");
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(project)}/schedule/pdf`, { credentials: "include" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        setError(data.message || "Không xuất được PDF.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `tien-do-${project}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      setError("Không xuất được PDF.");
    }
  }

  async function addTask() {
    if (!newCode.trim() || !newName.trim()) return setError("Nhập mã và tên hạng mục.");
    const parent = tasks.find((task) => task.id === newParent);
    if (!(await askConfirm(parent ? `Thêm hạng mục này? ${parent.code} sẽ thành nhóm.` : "Thêm hạng mục này?"))) return;
    const code = project;
    const token = loadToken.current;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(code)}/catalog`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "task", code: newCode.trim(), subject: newName.trim(), parentId: newParent || null }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        if (code === shownProject.current) setError(data.message || "Không thêm được hạng mục.");
        return;
      }
      setNewCode("");
      setNewName("");
      setNewParent("");
      setAdding(false);
      invalidate(`/api/projects/${encodeURIComponent(code)}/schedule`);
      if (code !== shownProject.current || token !== loadToken.current) return;
      await loadTasks(project, token);
      if (code === shownProject.current) setNotice("Đã thêm hạng mục.");
    } catch {
      if (code === shownProject.current) setError("Không thêm được hạng mục.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <ChoiceButtons label="Công trình" value={project} changeLabel="Đổi công trình" options={projects.map((row) => ({ id: row.name, label: row.project_name || row.name, hint: row.name }))} onChange={setProject} />
        </div>
        <button type="button" className="btn btn-secondary min-h-12" disabled={!project} onClick={() => void exportPdf()}>
          Xuất PDF
        </button>
      </div>
      {error ? <ErrorBanner message={error} /> : null}
      {notice ? <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{notice}</p> : null}
      {loading || (project && !tasksReady) ? <p className="text-sm text-slate-600">Đang tải…</p> : null}
      {overflow.length ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">Ngày hạng mục {overflow.join(", ")} lệch quá xa. Sửa ngày để hiện lịch.</p> : null}

      {project && tasks.length ? (
        <section className="@container overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-center text-xl font-black tracking-wide text-slate-950">TIẾN ĐỘ THI CÔNG</h2>
            <p className="mt-1 text-center text-sm font-semibold text-slate-700">Gói thầu: {current?.project_name || current?.name || project}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-max border-collapse text-sm">
              <thead>
                <tr className="bg-[#FFFF00] text-center font-bold text-slate-950">
                  <th className="sticky left-0 z-20 w-[4.5rem] min-w-[4.5rem] max-w-[4.5rem] border border-slate-300 bg-[#FFFF00] px-2 py-2">STT</th>
                  <th className="sticky left-[4.5rem] z-20 w-[clamp(6.5rem,24vw,20rem)] min-w-[6.5rem] max-w-[20rem] border border-slate-300 bg-[#FFFF00] px-2 py-2 text-left">Tên công việc</th>
                  <th className="min-w-24 border border-slate-300 px-2 py-2">Bắt đầu</th>
                  <th className="min-w-24 border border-slate-300 px-2 py-2">Kết thúc</th>
                  <th className="min-w-16 border border-slate-300 px-2 py-2">Số ngày</th>
                  {months.map((month) => (
                    <th key={month.key} className="border border-slate-300 px-1 py-2" colSpan={month.days.length}>
                      {month.label}
                    </th>
                  ))}
                </tr>
                <tr className="bg-[#FFFF00] text-center text-xs font-bold text-slate-950">
                  <th className="sticky left-0 z-20 w-[4.5rem] border border-slate-300 bg-[#FFFF00]" />
                  <th className="sticky left-[4.5rem] z-20 border border-slate-300 bg-[#FFFF00]" />
                  <th className="border border-slate-300" />
                  <th className="border border-slate-300" />
                  <th className="border border-slate-300" />
                  {days.map((day) => (
                    <th key={day} className={`min-w-8 border border-slate-300 px-0.5 py-1 ${weekend(day) ? "bg-slate-200" : ""} ${day === today ? "ring-2 ring-inset ring-orange-600" : ""}`}>
                      {Number(day.slice(8))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => (
                  <TaskRows
                    key={task.id}
                    task={task}
                    days={days}
                    today={today}
                    open={openId === task.id}
                    canPlan={canPlan && !busy}
                    canActual={canActual && !busy}
                    onOpen={() => setOpenId((id) => (id === task.id ? "" : task.id))}
                    onEdit={(patch) => edit(task.id, patch)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-1 px-4 py-3 text-sm text-slate-700">
            <p className="font-semibold">Ghi chú:</p>
            <p>- Ngày trên bảng là ngày dự kiến. Tiến độ thi công tính từ khi nhà máy chính thức phát hành.</p>
            <p>- Ngày trên bảng không gồm ngày nghỉ lễ, tết, mưa bão.</p>
          </div>
        </section>
      ) : null}

      {canActual && (dirty.length || notice) ? (
        <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 shadow-lg ring-1 ring-slate-200 lg:bottom-4">
          <button type="button" className="btn btn-primary min-h-12" disabled={busy} onClick={() => void save()}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            Lưu tiến độ
          </button>
          {notice ? <p className="text-sm font-semibold text-emerald-800">{notice}</p> : null}
          {error ? <p className="text-sm font-semibold text-red-700">{error}</p> : null}
        </div>
      ) : null}

      {canPlan && project ? (
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          {adding ? (
            <div className="grid gap-2">
              <input className="field" value={newCode} onChange={(event) => setNewCode(event.target.value)} placeholder="Mã hạng mục" aria-label="Mã hạng mục" />
              <input className="field" value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Tên công việc" aria-label="Tên công việc" />
              <ChoiceButtons
                label="Hạng mục cha"
                value={newParent}
                changeLabel="Đổi hạng mục cha"
                empty="Không có hạng mục cha"
                options={[{ id: "", label: "Không có hạng mục cha" }, ...tasks.map((task) => ({ id: task.id, label: `${task.code} · ${task.subject}` }))]}
                onChange={setNewParent}
              />
              <button type="button" className="btn btn-primary min-h-12" disabled={busy} onClick={() => void addTask()}>Thêm hạng mục</button>
              <button type="button" className="btn btn-secondary min-h-12" onClick={() => setAdding(false)}>Đóng</button>
            </div>
          ) : (
            <button type="button" className="btn btn-secondary min-h-12" onClick={() => setAdding(true)}>Thêm hạng mục</button>
          )}
        </div>
      ) : null}

      {tasksReady && project && tasks.length === 0 ? <p className="text-sm text-slate-600">Công trình chưa có hạng mục.</p> : null}
    </div>
  );
}

function TaskRows({
  task,
  days,
  today,
  open,
  canPlan,
  canActual,
  onOpen,
  onEdit,
}: {
  task: Task;
  days: string[];
  today: string;
  open: boolean;
  canPlan: boolean;
  canActual: boolean;
  onOpen: () => void;
  onEdit: (patch: Partial<Task>) => void;
}) {
  const start = task.arrowStart ? days.indexOf(task.arrowStart) : -1;
  const end = task.arrowEnd ? days.indexOf(task.arrowEnd) : -1;
  return (
    <>
      <tr className={task.visualGroup ? "bg-slate-50 font-bold" : ""}>
        <td className="sticky left-0 z-10 w-[4.5rem] min-w-[4.5rem] max-w-[4.5rem] break-all border border-slate-300 bg-white px-1 py-2 text-center">{task.code}</td>
        <td className="sticky left-[4.5rem] z-10 w-[clamp(6.5rem,24vw,20rem)] min-w-[6.5rem] max-w-[20rem] border border-slate-300 bg-white px-2 py-2">
          <button type="button" data-quiet className="min-h-12 w-full text-left" aria-expanded={open} onClick={onOpen} style={{ paddingLeft: `${task.depth * 12}px` }}>
            <span className="break-words text-slate-950">{task.subject}</span>
            <span className={`mt-1 block text-xs font-semibold ${task.mark === "tre" ? "text-red-700" : "text-slate-600"}`}>
              {MARK[task.mark]}
              {task.mark === "tre" ? ` ${task.lateDays} ngày` : ""}
              {task.mark === "xong" && task.lateDays ? `, muộn ${task.lateDays} ngày` : ""}
              {task.incomplete ? " · Chưa đủ ngày" : ""}
            </span>
          </button>
        </td>
        <td className="border border-slate-300 px-2 py-2 text-center">{showDay(task.plannedStart)}</td>
        <td className="border border-slate-300 px-2 py-2 text-center">{showDay(task.plannedEnd)}</td>
        <td className="border border-slate-300 px-2 py-2 text-center">{task.days ?? "—"}</td>
        {task.incomplete && days.length ? (
          <td className="border border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-slate-500" colSpan={days.length}>Chưa đủ ngày</td>
        ) : days.map((day, index) => {
          const on = start >= 0 && end >= 0 && index >= start && index <= end;
          const tip = on && index === end;
          return (
            <td key={day} className={`relative h-10 min-w-8 border p-0 ${day === today ? "border-orange-600 bg-orange-50" : weekend(day) ? "border-slate-200 bg-slate-100" : "border-slate-200 bg-white"}`}>
              {on ? (
                <span
                  className="absolute inset-y-2 left-0 right-0"
                  style={{
                    background: task.arrowColor || "#00B0F0",
                    clipPath: tip ? "polygon(0 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 0 100%)" : undefined,
                    marginLeft: index === start ? 2 : 0,
                    marginRight: tip ? 2 : 0,
                  }}
                />
              ) : null}
            </td>
          );
        })}
      </tr>
      {open ? (
        <tr>
          <td className="border border-slate-200 bg-slate-50 px-3 py-3" colSpan={5 + Math.max(days.length, 1)}>
            <div className="sticky left-0 grid w-[min(100cqw,36rem)] max-w-[100cqw] gap-2 sm:grid-cols-2">
              <DateField label="Bắt đầu kế hoạch" value={task.plannedStart} disabled={!canPlan} onChange={(value) => onEdit({ plannedStart: value })} />
              <DateField label="Kết thúc kế hoạch" value={task.plannedEnd} disabled={!canPlan} onChange={(value) => onEdit({ plannedEnd: value })} />
              <DateField label="Bắt đầu thực tế" value={task.actualStart} disabled={!canActual} onChange={(value) => onEdit({ actualStart: value })} />
              <DateField label="Kết thúc thực tế" value={task.actualEnd} disabled={!canActual} onChange={(value) => onEdit({ actualEnd: value })} />
              <input className="field" placeholder="Lý do trễ, nếu trễ" disabled={!canActual} value={task.delayReason || ""} onChange={(event) => onEdit({ delayReason: event.target.value })} />
              <input className="field" placeholder="Biện pháp khắc phục" disabled={!canActual} value={task.recoveryNote || ""} onChange={(event) => onEdit({ recoveryNote: event.target.value })} />
            </div>
          </td>
        </tr>
      ) : null}
    </>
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
      <input className="field min-h-12" type="date" disabled={disabled} value={value || ""} onChange={(event) => onChange(event.target.value || null)} />
    </label>
  );
}

function showDay(value: string | null) {
  if (!value) return "—";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function weekend(day: string) {
  const week = new Date(`${day}T00:00:00Z`).getUTCDay();
  return week === 0 || week === 6;
}

function todayHoChiMinh() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
}

function monthGroups(days: string[]) {
  const groups: { key: string; label: string; days: string[] }[] = [];
  for (const day of days) {
    const key = day.slice(0, 7);
    const last = groups.at(-1);
    if (!last || last.key !== key) groups.push({ key, label: `Th${Number(day.slice(5, 7))}`, days: [day] });
    else last.days.push(day);
  }
  return groups;
}
