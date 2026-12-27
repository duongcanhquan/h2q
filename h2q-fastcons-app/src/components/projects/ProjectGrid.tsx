"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  CircleCheck,
  CircleDashed,
  ClipboardList,
  Folder,
  FolderKanban,
  FolderOpen,
  Hammer,
  ListPlus,
  ListTree,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Search,
  Trash2,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ProjectRow } from "@/lib/domain/types";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { EmptyState } from "@/components/ui/EmptyState";
import { getJson, invalidate, peek } from "@/lib/api/cache";
import type { ProjectProgressRow } from "@/lib/supabase/database.types";
import { Progress } from "@/components/ui/progress";
import { projectPercent, progressLabel, projectStatusLabel, statusTone } from "@/components/projects/ProjectCard";
import { canOpenPath, type Duty } from "@/lib/construction/duties";
import { canSeeSiteWork, projectCounts, projectShelfRank } from "@/lib/construction/rules";
import { folderTone, rowWash } from "@/lib/construction/list-tone";
import { foldSearch } from "@/lib/construction/supplier-catalog";
import { OpenProject } from "@/components/projects/OpenProject";
import { LookupField } from "@/components/ui/LookupField";
import { askConfirm } from "@/components/ui/ConfirmHost";

const PROJECTS_URL = "/api/projects?lite=1";

function cachedProjects(): ProjectRow[] {
  const hit = peek(PROJECTS_URL);
  if (!hit || hit.status < 200 || hit.status >= 300) return [];
  const body = hit.body as { projects?: ProjectRow[] };
  return body.projects || [];
}

type Access = { role: string; duties: Duty[] };

type SiteTask = {
  id: string;
  code: string;
  subject: string;
  isGroup?: boolean;
  actualStart: string | null;
  actualEnd: string | null;
  delayReason: string | null;
  mark: string;
  lateDays: number;
};

type Door = {
  label: string;
  detail: string;
  icon: LucideIcon;
  href: (code: string) => string;
  gate: string;
  tone: string;
  stat?: (project: ProjectRow, live?: ProjectProgressRow) => string;
};

const DOORS: { title: string; adminOnly?: boolean; items: Door[] }[] = [
  {
    title: "Sổ công trình",
    items: [
      {
        label: "Báo cáo ngày",
        detail: "Khai báo ngày làm",
        icon: BookOpen,
        href: (code) => `/manage/${encodeURIComponent(code)}`,
        gate: "/project",
        tone: "door-tile door-tile-accent",
        stat: (project, live) =>
          live
            ? `${projectPercent(project)}% · phiếu chờ ${live.pending_count}`
            : `${projectPercent(project)}% tiến độ`,
      },
      {
        label: "Báo cáo tổng",
        detail: "Vấn đề và tiến độ",
        icon: ClipboardList,
        href: (code) => `/manage/${encodeURIComponent(code)}?tab=bao-cao`,
        gate: "/manage",
        tone: "door-tile",
      },
      {
        label: "Thông tin & Tài liệu",
        detail: "Hồ sơ và thông tin",
        icon: FolderOpen,
        href: (code) => `/manage/${encodeURIComponent(code)}?tab=tai-lieu`,
        gate: "/manage",
        tone: "door-tile",
      },
    ],
  },
];

export function ProjectGrid({ projectCode = "" }: { projectCode?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [projects, setProjects] = useState<ProjectRow[]>(() => cachedProjects());
  const [ready, setReady] = useState(() => cachedProjects().length > 0);
  const [error, setError] = useState("");
  const [access, setAccess] = useState<Access | null>(null);
  const [selected, setSelected] = useState(projectCode);
  const [query, setQuery] = useState("");
  const [openCustomer, setOpenCustomer] = useState("");
  const [tasks, setTasks] = useState<SiteTask[]>([]);
  const [tasksReady, setTasksReady] = useState(false);
  const [tasksNote, setTasksNote] = useState("");
  const [creating, setCreating] = useState(false);

  async function load() {
    setError("");
    const entry = await getJson(PROJECTS_URL);
    const body = (entry.body || {}) as { message?: string; projects?: ProjectRow[] };
    if (!entry.ok) {
      setError(body.message || "Lỗi tải dự án");
      return;
    }
    setProjects(body.projects || []);
    setReady(true);
  }

  useEffect(() => {
    void load();
    getJson("/api/auth/session")
      .then((entry) => entry.body as { app_role?: string; duties?: Duty[] })
      .then((data) => {
        setAccess({ role: data.app_role || "", duties: Array.isArray(data.duties) ? data.duties : [] });
      })
      .catch(() => setAccess({ role: "", duties: ["thi_cong"] }));
  }, []);

  useEffect(() => {
    if (!projects.length) return;
    setSelected((current) => {
      const asked = projectCode || new URLSearchParams(window.location.search).get("project") || "";
      if (asked && projects.some((project) => project.name === asked)) return asked;
      if (current && projects.some((project) => project.name === current)) return current;
      return "";
    });
  }, [projects, projectCode]);

  useEffect(() => {
    const project = projects.find((item) => item.name === selected);
    if (!project) return;
    setOpenCustomer(project.customer?.trim() || "Chưa gắn khách hàng");
  }, [projects, selected]);

  useEffect(() => {
    if (!selected) {
      setTasks([]);
      setTasksReady(false);
      setTasksNote("");
      return;
    }
    let cancelled = false;
    setTasks([]);
    setTasksReady(false);
    setTasksNote("");
    const currentProject = projects.find((item) => item.name === selected);
    if (access && currentProject && !canSeeSiteWork({ role: access.role, duties: access.duties, status: currentProject.status, gate: currentProject.gate })) {
      setTasks([]);
      setTasksReady(true);
      setTasksNote("Công trình chưa bắt đầu. Hạng mục chỉ mở khi công trình đã chạy.");
      return;
    }
    getJson(`/api/projects/${encodeURIComponent(selected)}/schedule`)
      .then((entry) => {
        if (cancelled) return;
        const body = (entry.body || {}) as { message?: string; tasks?: SiteTask[] };
        if (!entry.ok) {
          setTasks([]);
          setTasksReady(true);
          setTasksNote(body.message || "Không xem được hạng mục.");
          return;
        }
        setTasks(body.tasks || []);
        setTasksReady(true);
      })
      .catch(() => {
        if (!cancelled) setTasksNote("Không xem được hạng mục.");
      });
    return () => {
      cancelled = true;
    };
  }, [selected, access, projects]);

  const visible = useMemo(() => {
    const text = foldSearch(query);
    if (!text) return projects;
    return projects.filter((project) => foldSearch(`${project.project_name || ""} ${project.name} ${project.customer || ""}`).includes(text));
  }, [projects, query]);

  const current = projects.find((project) => project.name === selected) || null;
  const canOpenNew = access?.role === "superadmin" || Boolean(access?.duties.includes("quan_ly"));

  function remember(code: string) {
    router.replace(`${pathname}?project=${encodeURIComponent(code)}`, { scroll: false });
  }

  async function opened(code: string) {
    setCreating(false);
    await load();
    setSelected(code);
    remember(code);
  }

  function chooseCustomer(name: string) {
    setOpenCustomer(name);
    const current = projects.find((item) => item.name === selected);
    const currentName = current?.customer?.trim() || "Chưa gắn khách hàng";
    if (currentName !== name) setSelected("");
  }

  function choose(code: string) {
    setSelected(code);
    remember(code);
  }

  return (
    <div className="space-y-4">
      {canOpenNew ? (
        <div className="flex justify-end">
          <button type="button" onClick={() => setCreating((open) => !open)} className="btn btn-primary text-sm">{creating ? "Đóng" : "Mở công trình mới"}</button>
        </div>
      ) : null}

      {creating && canOpenNew ? <OpenProject onCreated={(code) => void opened(code)} onClose={() => setCreating(false)} /> : null}
      {error ? <ErrorBanner message={error} /> : null}
      {ready && !error && projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="size-10 text-slate-400" />}
          title="Chưa có dự án"
          description="Tài khoản của bạn chưa được phân công dự án đang thi công."
        />
      ) : null}

      {projects.length > 0 ? (
        <div className="space-y-3">
          {openCustomer || current ? (
            <button type="button" className="flex min-h-12 w-full items-center justify-between rounded-2xl bg-white px-4 text-left ring-1 ring-slate-200 lg:hidden" onClick={() => { if (current) setSelected(""); else { setOpenCustomer(""); setSelected(""); } }}>
              <span className="text-sm font-semibold text-slate-950">{current ? (current.project_name || current.name) : openCustomer}</span>
              <span className="text-sm font-semibold text-[#9A3412]">{current ? "Đổi công trình" : "Đổi khách"}</span>
            </button>
          ) : (
            <label className="flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200">
              <Search className="size-4 shrink-0 text-slate-500" aria-hidden />
              <input
                className="min-h-12 w-full bg-transparent text-base outline-none"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Tìm theo tên công trình"
                aria-label="Tìm công trình"
              />
            </label>
          )}
          <div className="flex w-full min-w-0 flex-col gap-3 lg:flex-row lg:items-stretch lg:overflow-x-auto lg:pb-2" aria-live="polite">
            <TreeColumn title="Khách hàng" size="side" phone={openCustomer || current ? "hide" : "show"}>
              {customerGroups(visible).length === 0 ? <p className="px-3 py-3 text-sm text-slate-500">Không thấy tên này.</p> : null}
              {customerGroups(visible).map(([customer, rows], index) => {
                const on = openCustomer === customer;
                const tone = folderTone(index);
                return (
                  <button key={customer} type="button" data-quiet aria-pressed={on} onClick={() => chooseCustomer(customer)} className={`mx-2 my-1 flex min-h-12 w-[calc(100%-1rem)] items-start gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold ring-1 ring-black/10 ${on ? "bg-white ring-2 ring-[#EA580C] text-slate-950" : tone.head}`}>
                    {on ? <FolderOpen className="mt-0.5 size-4 shrink-0" aria-hidden /> : <Folder className="mt-0.5 size-4 shrink-0" aria-hidden />}
                    <span className="min-w-0 flex-1 break-words">{customer}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${on ? "bg-[#FFF7ED] text-[#9A3412]" : tone.chip}`}>{rows.length}</span>
                  </button>
                );
              })}
            </TreeColumn>
            {openCustomer || query.trim() ? (
              <TreeColumn title={openCustomer || "Kết quả tìm"} size="jobs" phone={current ? "hide" : "show"} compact={Boolean(current)}>
                {shelfBuckets(query.trim() ? visible : ((customerGroups(visible).find(([name]) => name === openCustomer)?.[1]) || [])).map((bucket) => (
                  <section key={bucket.label}>
                    <p className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">{bucket.label}</p>
                    {bucket.rows.map((project, index) => {
                      const on = project.name === selected;
                      const trouble = on && tasksReady && splitTasks(tasks).issues.length > 0;
                      const tone = projectTone(project.phase_code, trouble);
                      const done = project.phase_code === "xong";
                      return (
                        <button key={project.name} type="button" data-quiet aria-pressed={on} onClick={() => choose(project.name)} className={`mx-2 my-1 flex min-h-12 w-[calc(100%-1rem)] items-start rounded-xl px-3 py-2 text-left ring-1 ring-slate-200 ${on ? "bg-white ring-2 ring-[#EA580C]" : rowWash(index)} ${tone}`}>
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold break-words">{project.project_name || project.name}</span>
                            <span className="mt-0.5 block text-xs">{done ? "Đã xong" : project.phase_label || projectStatusLabel(project.status)}</span>
                          </span>
                        </button>
                      );
                    })}
                  </section>
                ))}
              </TreeColumn>
            ) : null}
            {current ? (
              <TreeColumn title="Tình trạng" size="status" phone="show">
                <ProjectStatus
                  project={current}
                  tasks={tasks}
                  tasksReady={tasksReady}
                  note={tasksNote}
                  access={access}
                  onChanged={(next) => {
                    if (!next) setSelected("");
                    else setSelected(next);
                    invalidate("/api/projects");
                    void load();
                  }}
                />
              </TreeColumn>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function customerGroups(projects: ProjectRow[]) {
  const map = new Map<string, ProjectRow[]>();
  for (const project of projects) {
    const key = project.customer?.trim() || "Chưa gắn khách hàng";
    map.set(key, [...(map.get(key) || []), project]);
  }
  const entries = [...map.entries()].map(([customer, rows]) => [customer, [...rows].sort((a, b) => (
    projectShelfRank(a.phase_code) - projectShelfRank(b.phase_code)
    || (a.project_name || a.name).localeCompare(b.project_name || b.name, "vi")
  ))] as [string, ProjectRow[]]);
  entries.sort((a, b) => {
    const rank = Math.min(...a[1].map((row) => projectShelfRank(row.phase_code))) - Math.min(...b[1].map((row) => projectShelfRank(row.phase_code)));
    return rank || a[0].localeCompare(b[0], "vi");
  });
  return entries;
}

function TreeColumn({ title, size, phone = "show", compact = false, children }: { title: string; size: "side" | "jobs" | "status"; phone?: "show" | "hide"; compact?: boolean; children: ReactNode }) {
  const width = size === "status" ? "lg:w-0 lg:min-w-[32rem] lg:flex-1" : size === "jobs" ? "lg:w-[24rem] lg:shrink-0" : "lg:w-[18rem] lg:shrink-0";
  return (
    <section className={`glass-card flex w-full min-w-0 flex-col overflow-hidden lg:max-h-[calc(100dvh-13rem)] ${phone === "hide" ? "max-lg:hidden" : ""} ${width}`}>
      <h2 className="section-title border-b border-white/70 px-3 py-2">{title}</h2>
      <div className={`scroll-rows min-h-0 flex-1 overflow-y-auto ${compact ? "max-lg:max-h-64" : "lg:overflow-y-auto"}`}>{children}</div>
    </section>
  );
}

function projectTone(phase: string | undefined, trouble: boolean) {
  if (phase === "xong") return "text-slate-500";
  if (trouble || phase === "tam_dung" || phase === "huy") return "text-red-700";
  if (phase === "dang_trien_khai") return "text-emerald-700";
  return "text-orange-700";
}

function shelfBuckets(rows: ProjectRow[]) {
  const buckets = [
    { label: "Đang làm", rows: [] as ProjectRow[] },
    { label: "Chuẩn bị làm", rows: [] as ProjectRow[] },
    { label: "Đã xong", rows: [] as ProjectRow[] },
  ];
  for (const row of rows) {
    const rank = projectShelfRank(row.phase_code);
    buckets[rank === 1 ? 1 : rank === 2 ? 2 : 0].rows.push(row);
  }
  return buckets.filter((bucket) => bucket.rows.length > 0);
}

function splitTasks(tasks: SiteTask[]) {
  const leaves = tasks.filter((task) => !task.isGroup);
  return {
    done: leaves.filter((task) => Boolean(task.actualEnd)),
    doing: leaves.filter((task) => !task.actualEnd && Boolean(task.actualStart)),
    waiting: leaves.filter((task) => !task.actualEnd && !task.actualStart),
    issues: leaves.filter((task) => task.mark === "tre" || Boolean((task.delayReason || "").trim())),
    ratio: leaves.length ? Math.round((leaves.filter((task) => task.actualEnd).length / leaves.length) * 100) : null,
    total: leaves.length,
  };
}

function ProjectStatus({
  project,
  live,
  tasks,
  tasksReady,
  note,
  access,
  onChanged,
}: {
  project: ProjectRow;
  live?: ProjectProgressRow;
  tasks: SiteTask[];
  tasksReady: boolean;
  note: string;
  access: Access | null;
  onChanged: (nextCode: string | null) => void;
}) {
  const code = project.name;
  const groups = splitTasks(tasks);
  const doneCount = groups.done.length;
  const ratio = tasksReady && groups.total ? groups.ratio : null;
  const pending = live?.pending_count || 0;
  const doors = DOORS.filter((group) => !group.adminOnly || access?.role === "superadmin").flatMap((group) => group.items);
  const [openBucket, setOpenBucket] = useState("");
  const buckets = [
    { id: "done", title: "Đã xong", rows: groups.done, icon: CircleCheck },
    { id: "doing", title: "Đang làm", rows: groups.doing, icon: Hammer },
    { id: "wait", title: "Chưa xong", rows: groups.waiting, icon: CircleDashed },
    { id: "issue", title: "Vấn đề", rows: groups.issues, icon: TriangleAlert },
  ];
  const opened = buckets.find((bucket) => bucket.id === openBucket);

  return (
    <div className="space-y-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-base font-semibold break-words text-slate-950">{project.project_name || project.name}</p>
          <p className="text-sm text-slate-600">{project.customer || "Chưa gắn khách hàng"}</p>
        </div>
        <span className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-semibold ${statusTone(project.phase_code || project.status)}`}>
          {project.phase_label || projectStatusLabel(project.status)}
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {doors.map((item) => {
          const siteOpen = !access || canSeeSiteWork({ role: access.role, duties: access.duties, status: project.status, gate: project.gate });
          const allowed = (access ? canOpenPath(access.role, access.duties, item.gate) : item.gate === "/project") && siteOpen;
          const Icon = item.icon;
          const inner = (
            <>
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className="min-w-0 text-left">
                <span className="block leading-tight">{item.label}</span>
                <span className="mt-0.5 block text-xs font-medium opacity-80">{item.detail}</span>
              </span>
            </>
          );
          return allowed ? (
            <Link key={item.label} href={item.href(code)} className={`btn min-h-11 w-full justify-start gap-2 px-3 text-sm ${item.tone}`}>{inner}</Link>
          ) : (
            <span key={item.label} className={`btn min-h-11 w-full justify-start gap-2 px-3 text-sm opacity-50 ${item.tone}`} aria-disabled="true">{inner}</span>
          );
        })}
      </div>
      {ratio !== null && (project.phase_code === "dang_trien_khai" || project.phase_code === "sap_bat_dau") ? <Progress value={ratio} label={`Đã xong ${doneCount}/${groups.total} hạng mục`} /> : null}
      {note ? <p className="text-sm text-slate-600">{note}</p> : null}
      {access?.role === "superadmin" || access?.duties.includes("quan_ly") ? (
        <AdminProject project={project} tasks={tasks} admin={access?.role === "superadmin"} onChanged={onChanged} />
      ) : null}
      {tasksReady ? (
        <div className="phone-chips flex flex-wrap gap-2">
          {buckets.map((bucket) => {
            const on = openBucket === bucket.id;
            const count = bucket.id === "issue" ? bucket.rows.length + pending : bucket.rows.length;
            const Icon = bucket.icon;
            return (
              <button
                key={bucket.id}
                type="button"
                data-quiet
                aria-expanded={on}
                onClick={() => setOpenBucket(on ? "" : bucket.id)}
                className={`btn min-h-11 gap-2 text-sm ${on ? "btn-primary" : "btn-secondary"}`}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {bucket.title} {count}
              </button>
            );
          })}
        </div>
      ) : null}
      {opened?.id === "issue" ? (
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          {project.phase_code === "chuan_bi" ? <p className="text-sm text-slate-600">Chưa chạy, chưa tính ngày và tiến độ.</p> : null}
          {project.phase_code === "tam_dung" ? <p className="text-sm text-slate-600">Đang tạm dừng, chưa tính trễ.</p> : null}
          {pending > 0 ? <p className="text-sm text-slate-800">{pending} số đang chờ xác nhận</p> : null}
          {projectCounts(project.phase_code) && groups.issues.length === 0 && pending === 0 ? <p className="text-sm text-slate-500">Chưa thấy việc trễ.</p> : null}
          <ul className="mt-1 space-y-1">
            {groups.issues.map((task, index) => (
              <li key={task.id} className={`rounded-lg px-2 py-2 text-sm text-slate-800 ring-1 ring-slate-200 ${rowWash(index)}`}>
                <span className="font-semibold">{task.subject}</span>
                {task.lateDays > 0 ? <span className="text-red-700"> · trễ {task.lateDays} ngày</span> : null}
                {task.delayReason ? <span className="text-slate-600"> · {task.delayReason}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : opened ? (
        <ul className="space-y-1">
          {opened.rows.length === 0 ? <li className="py-1 text-sm text-slate-500">Không có</li> : null}
          {opened.rows.map((task, index) => (
            <li key={task.id} className={`rounded-lg px-2 py-2 text-sm text-slate-800 ring-1 ring-slate-200 ${rowWash(index)}`}>{task.subject}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function AdminProject({
  project,
  tasks,
  admin,
  onChanged,
}: {
  project: ProjectRow;
  tasks: SiteTask[];
  admin: boolean;
  onChanged: (nextCode: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [headsOpen, setHeadsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [head, setHead] = useState("");
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [customerCreated, setCustomerCreated] = useState(false);
  const [form, setForm] = useState({
    code: project.name,
    name: project.project_name || project.name,
    customer: project.customer || "",
    start: (project.expected_start_date || "").slice(0, 10),
    end: (project.expected_end_date || "").slice(0, 10),
    status: project.status || "Open",
  });

  useEffect(() => {
    if (!editing) return;
    void getJson("/api/directory").then((entry) => {
      const body = (entry.body || {}) as { customers?: { id: string; name: string }[] };
      if (entry.ok) setCustomers(body.customers || []);
    });
  }, [editing]);

  async function send(path: string, method: string, body?: unknown) {
    const response = await fetch(path, {
      method,
      credentials: "include",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = (await response.json().catch(() => ({}))) as { message?: string; code?: string };
    if (!response.ok) throw new Error(data.message || "Không lưu được.");
    return data;
  }

  async function saveProject() {
    if (!(await askConfirm("Lưu thay đổi công trình này?"))) return;
    setBusy(true);
    setMessage("");
    try {
      const saved = await send(`/api/projects/${encodeURIComponent(project.name)}`, "PATCH", {
        code: form.code,
        name: form.name,
        customer: form.customer,
        customer_id: customerCreated ? "" : customers.find((item) => item.name === form.customer)?.id || "",
        new_customer_name: customerCreated ? form.customer : "",
        expected_start_date: form.start,
        expected_end_date: form.end,
        status: form.status,
      });
      setEditing(false);
      onChanged(saved.code || form.code);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Không lưu được.");
    } finally {
      setBusy(false);
    }
  }

  async function removeProject() {
    if (!(await askConfirm(`Xóa công trình ${project.project_name || project.name}?`))) return;
    setBusy(true);
    setMessage("");
    try {
      await send(`/api/projects/${encodeURIComponent(project.name)}`, "DELETE");
      onChanged(null);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Không xóa được.");
      setBusy(false);
    }
  }

  async function addHead() {
    const subject = head.trim();
    if (!subject) return;
    if (!(await askConfirm("Thêm hạng mục này?"))) return;
    setBusy(true);
    setMessage("");
    try {
      const code = `HM-${String(tasks.filter((task) => !task.isGroup).length + 1).padStart(2, "0")}`;
      await send(`/api/projects/${encodeURIComponent(project.name)}/catalog`, "POST", { kind: "task", code, subject });
      setHead("");
      onChanged(project.name);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Không thêm được hạng mục.");
    } finally {
      setBusy(false);
    }
  }

  async function run(action: string) {
    const ask = action === "start"
      ? "Bắt đầu chạy công trình này?"
      : action === "pause"
        ? "Tạm dừng dự án này?"
        : action === "resume"
          ? "Chạy lại dự án này?"
          : "Lấy hạng mục từ dự toán vào công trình này?";
    if (!(await askConfirm(ask))) return;
    setBusy(true);
    setMessage("");
    try {
      await send(`/api/projects/${encodeURIComponent(project.name)}/run`, "POST", {
        action,
        expected_start_date: form.start,
        expected_end_date: form.end,
      });
      onChanged(project.name);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Không cập nhật được.");
    } finally {
      setBusy(false);
    }
  }

  async function removeHead(task: SiteTask) {
    if (!(await askConfirm(`Bỏ hạng mục ${task.subject}?`))) return;
    setBusy(true);
    setMessage("");
    try {
      await send(`/api/projects/${encodeURIComponent(project.name)}/catalog?kind=task&id=${encodeURIComponent(task.id)}`, "DELETE");
      onChanged(project.name);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Không bỏ được hạng mục.");
    } finally {
      setBusy(false);
    }
  }

  const phase = project.phase_code;
  const leaves = tasks.filter((task) => !task.isGroup).length;
  const canStart = phase === "chuan_bi" || phase === "thuc_dia" || phase === "cho_valid";
  const canPause = phase === "dang_trien_khai" || phase === "sap_bat_dau";
  const canResume = phase === "tam_dung";

  return (
    <section className="space-y-2">
      {canStart ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-slate-500">Ngày bắt đầu
            <input className="field text-sm" type="date" value={form.start} onChange={(event) => setForm({ ...form, start: event.target.value })} />
          </label>
          <label className="text-xs text-slate-500">Dự kiến kết thúc
            <input className="field text-sm" type="date" value={form.end} onChange={(event) => setForm({ ...form, end: event.target.value })} />
          </label>
        </div>
      ) : null}
      <div className="phone-actions flex flex-wrap gap-2">
        {canStart ? <button type="button" className="btn btn-primary min-h-12 gap-2 text-sm" disabled={busy || !form.start || !form.end || leaves < 1} onClick={() => void run("start")}><Play className="size-4 shrink-0" aria-hidden />Bắt đầu chạy</button> : null}
        {canPause ? <button type="button" className="btn btn-secondary min-h-11 gap-2 text-sm" disabled={busy} onClick={() => void run("pause")}><Pause className="size-4 shrink-0" aria-hidden />Tạm dừng</button> : null}
        {canResume ? <button type="button" className="btn btn-primary min-h-11 gap-2 text-sm" disabled={busy} onClick={() => void run("resume")}><RotateCcw className="size-4 shrink-0" aria-hidden />Chạy lại</button> : null}
        {admin ? <button type="button" className="btn btn-secondary min-h-11 gap-2 text-sm" disabled={busy} onClick={() => void run("heads")}><ListPlus className="size-4 shrink-0" aria-hidden />Lấy hạng mục từ dự toán</button> : null}
        {admin ? <button type="button" className="btn btn-secondary min-h-11 gap-2 text-sm" onClick={() => setEditing((open) => !open)}>{editing ? <X className="size-4 shrink-0" aria-hidden /> : <Pencil className="size-4 shrink-0" aria-hidden />}{editing ? "Đóng sửa" : "Sửa"}</button> : null}
        {admin ? <button type="button" className="btn min-h-11 gap-2 bg-red-50 text-sm text-red-700" disabled={busy} onClick={() => void removeProject()}><Trash2 className="size-4 shrink-0" aria-hidden />Xóa</button> : null}
        <button type="button" data-quiet aria-expanded={headsOpen} className={`btn min-h-11 gap-2 text-sm ${headsOpen ? "btn-primary" : "btn-secondary"}`} onClick={() => setHeadsOpen((open) => !open)}><ListTree className="size-4 shrink-0" aria-hidden />Hạng mục {leaves}</button>
      </div>
      {canStart && (!form.start || !form.end || leaves < 1) ? <p className="text-sm text-slate-600">Cần ngày bắt đầu, ngày dự kiến kết thúc và ít nhất một hạng mục.</p> : null}
      {message ? <p className="text-sm text-red-700">{message}</p> : null}
      {editing ? (
        <div className="grid gap-2">
          <input className="field text-sm" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} aria-label="Mã" />
          <input className="field text-sm" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} aria-label="Tên" />
          <LookupField
            label="Khách hàng"
            text={form.customer}
            createKind="customer"
            options={customers.map((item) => ({ id: item.id, label: item.name }))}
            onPick={(option) => {
              setCustomers((rows) => rows.some((row) => row.id === option.id) ? rows : [...rows, { id: option.id, name: option.label }]);
              setCustomerCreated(false);
              setForm({ ...form, customer: option.label });
            }}
          />
          <input className="field text-sm" type="date" value={form.start} onChange={(event) => setForm({ ...form, start: event.target.value })} aria-label="Bắt đầu" />
          <input className="field text-sm" type="date" value={form.end} onChange={(event) => setForm({ ...form, end: event.target.value })} aria-label="Kết thúc" />
          <div className="grid grid-cols-3 gap-2">
            {([["Open", "Đang mở"], ["On Hold", "Tạm dừng"], ["Completed", "Đã xong"]] as const).map(([value, label]) => (
              <button key={value} type="button" className={`btn min-h-12 ${form.status === value ? "btn-primary" : "btn-secondary"}`} onClick={() => setForm({ ...form, status: value })}>{label}</button>
            ))}
          </div>
          <button type="button" className="btn btn-primary text-sm" disabled={busy} onClick={() => void saveProject()}>Lưu công trình</button>
        </div>
      ) : null}
      {headsOpen ? (
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <div className="flex gap-2">
            <input className="field text-sm" value={head} onChange={(event) => setHead(event.target.value)} placeholder="Hạng mục mới" aria-label="Hạng mục mới" />
            <button type="button" className="btn btn-secondary shrink-0 text-sm" disabled={busy} onClick={() => void addHead()}>Thêm</button>
          </div>
          <ul className="mt-2 space-y-1">
            {tasks.filter((task) => !task.isGroup).map((task, index) => (
              <li key={task.id} className={`flex min-h-11 items-center justify-between gap-2 rounded-lg px-2 text-sm ring-1 ring-slate-200 ${rowWash(index)}`}>
                <span className="min-w-0 flex-1 break-words">{task.subject}</span>
                <button type="button" className="inline-flex min-h-11 shrink-0 items-center px-2 font-semibold text-red-700" disabled={busy} onClick={() => void removeHead(task)}>Bỏ</button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
