"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Calculator,
  Camera,
  FileSpreadsheet,
  FolderKanban,
  Radio,
  RefreshCw,
  Search,
  type LucideIcon,
} from "lucide-react";
import { getActiveProjects } from "@/lib/api/client";
import type { ProjectRow } from "@/lib/domain/types";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { EmptyState } from "@/components/ui/EmptyState";
import { ApiError } from "@/lib/api/errors";
import { peek } from "@/lib/api/cache";
import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import type { ProjectProgressRow } from "@/lib/supabase/database.types";
import { Progress } from "@/components/ui/progress";
import { projectPercent, progressLabel, projectStatusLabel, statusTone } from "@/components/projects/ProjectCard";
import { ProjectGridSkeleton } from "@/components/projects/ProjectCardSkeleton";
import { canOpenPath, type Duty } from "@/lib/construction/duties";
import { finishedTooOld, projectShelfRank, todayInHoChiMinh } from "@/lib/construction/rules";

function cachedProjects(): ProjectRow[] {
  const hit = peek("/api/projects");
  if (!hit || hit.status < 200 || hit.status >= 300) return [];
  const body = hit.body as { projects?: ProjectRow[] };
  return body.projects || [];
}

type Access = { role: string; duties: Duty[] };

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
    title: "Hiện trường",
    items: [
      {
        label: "Ngày công trường",
        detail: "Việc, ảnh, giờ",
        icon: BookOpen,
        href: (code) => `/project/${code}/diary`,
        gate: "/project",
        tone: "door-tile door-tile-accent",
        stat: (project, live) =>
          live
            ? `${projectPercent(project)}% · phiếu chờ ${live.pending_count}`
            : `${projectPercent(project)}% tiến độ`,
      },
    ],
  },
  {
    title: "Theo dõi",
    adminOnly: true,
    items: [
      {
        label: "Dự toán",
        detail: "Nội bộ, xuất Excel",
        icon: Calculator,
        href: (code) => `/estimate?project=${code}`,
        gate: "/estimate",
        tone: "door-tile",
      },
      {
        label: "Báo giá",
        detail: "Gửi khách, xuất Excel",
        icon: FileSpreadsheet,
        href: (code) => `/client-quote?project=${code}`,
        gate: "/client-quote",
        tone: "door-tile door-tile-accent",
      },
      {
        label: "Báo cáo",
        detail: "Ngày làm và ảnh",
        icon: Camera,
        href: (code) => `/reports?project=${code}`,
        gate: "/reports",
        tone: "door-tile",
      },
    ],
  },
];

export function ProjectGrid() {
  const [projects, setProjects] = useState<ProjectRow[]>(() => cachedProjects());
  const [progressById, setProgressById] = useState<Record<string, ProjectProgressRow>>({});
  const [realtimeOn, setRealtimeOn] = useState(false);
  const [loading, setLoading] = useState(() => cachedProjects().length === 0);
  const [error, setError] = useState("");
  const [access, setAccess] = useState<Access | null>(null);
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [openCustomer, setOpenCustomer] = useState("");
  const [rail, setRail] = useState(false);

  async function load(forceSpinner = false) {
    if (forceSpinner || projects.length === 0) setLoading(true);
    setError("");
    try {
      const data = await getActiveProjects();
      setProjects(data.projects || []);
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : "Lỗi tải dự án");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = window.setTimeout(() => {
      void load();
      fetch("/api/auth/session", { credentials: "include" })
        .then((response) => response.json())
        .then((data: { app_role?: string; duties?: Duty[] }) => {
          setAccess({ role: data.app_role || "", duties: Array.isArray(data.duties) ? data.duties : [] });
        })
        .catch(() => setAccess({ role: "", duties: ["thi_cong"] }));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!projects.length) return;
    setSelected((current) => {
      if (current && projects.some((project) => project.name === current)) return current;
      const fromUrl = new URLSearchParams(window.location.search).get("project");
      if (fromUrl && projects.some((project) => project.name === fromUrl)) return fromUrl;
      const today = todayInHoChiMinh();
      const first = projects.find((project) => !finishedTooOld(project.phase_code, project.expected_end_date, today));
      return (first || projects[0]).name;
    });
  }, [projects]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      const t = window.setTimeout(() => setRealtimeOn(false), 0);
      return () => window.clearTimeout(t);
    }

    let cancelled = false;

    async function hydrateProgress() {
      const { data } = await supabase!.from("project_progress").select("*").limit(200);
      if (cancelled || !data) return;
      const map: Record<string, ProjectProgressRow> = {};
      for (const row of data as ProjectProgressRow[]) {
        map[row.project_id] = row;
      }
      setProgressById(map);
    }

    void hydrateProgress();

    const channel = supabase
      .channel("h2q-project-progress")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "project_progress" },
        (payload) => {
          const row = (payload.new || payload.old) as ProjectProgressRow | undefined;
          if (!row?.project_id) return;
          if (payload.eventType === "DELETE") {
            setProgressById((prev) => {
              const next = { ...prev };
              delete next[row.project_id];
              return next;
            });
            return;
          }
          setProgressById((prev) => ({ ...prev, [row.project_id]: row }));
        },
      )
      .subscribe((status) => {
        setRealtimeOn(status === "SUBSCRIBED");
      });

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, []);

  const liveHint = useMemo(() => {
    return Object.values(progressById).reduce((n, p) => n + (p.pending_count || 0), 0);
  }, [progressById]);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    const today = todayInHoChiMinh();
    return projects.filter((project) => {
      if (!text && finishedTooOld(project.phase_code, project.expected_end_date, today)) return false;
      if (!text) return true;
      return `${project.project_name || ""} ${project.name} ${project.customer || ""}`.toLowerCase().includes(text);
    });
  }, [projects, query]);

  const current = projects.find((project) => project.name === selected) || null;

  function choose(code: string) {
    setSelected(code);
    setRail(false);
    const url = new URL(window.location.href);
    url.searchParams.set("project", code);
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
          <Radio className={`size-3.5 ${realtimeOn ? "text-emerald-600" : "text-slate-400"}`} />
          {realtimeOn ? `Đang nối · ${liveHint} phiếu chờ duyệt` : "Chưa nối kênh cập nhật"}
        </p>
        <button
          type="button"
          onClick={() => void load(true)}
          disabled={loading}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 text-sm font-medium text-slate-700 ring-1 ring-slate-200"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </button>
      </div>

      {error ? <ErrorBanner message={error} /> : null}
      {loading ? <ProjectGridSkeleton count={2} /> : null}

      {!loading && !error && projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="size-10 text-slate-400" />}
          title="Chưa có dự án"
          description="Tài khoản của bạn chưa được phân công dự án đang thi công."
        />
      ) : null}

      {!loading && projects.length > 0 ? (
        <section className="min-w-0 pr-12" aria-live="polite">
          {current ? <ProjectPane project={current} live={progressById[current.name]} access={access} /> : null}
        </section>
      ) : null}
      {!loading && projects.length > 0 ? (
        <div
          className="fixed right-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] top-16 z-30 lg:top-4 lg:bottom-4"
          onMouseEnter={() => setRail(true)}
          onMouseLeave={() => setRail(false)}
        >
          <button
            type="button"
            aria-label="Công trình theo khách hàng"
            aria-expanded={rail}
            onClick={() => setRail((open) => !open)}
            className="absolute top-1/2 right-0 z-10 flex h-36 w-11 -translate-y-1/2 items-center justify-center rounded-l-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#9A3412] shadow-sm"
          >
            <span className="[writing-mode:vertical-rl]">Công trình</span>
          </button>
          <aside className={`absolute inset-y-0 right-11 flex w-80 max-w-[calc(100vw-2.75rem)] flex-col border-l border-[#E2E8F0] bg-white shadow-lg ${rail ? "" : "hidden"}`}>
            <div className="px-3 pt-3 pb-2">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Công trình</p>
              <label className="mt-2 flex items-center gap-2 rounded-xl bg-slate-50 px-2 ring-1 ring-slate-200">
                <Search className="size-4 shrink-0 text-slate-500" aria-hidden />
                <input
                  className="min-h-11 w-full bg-transparent text-sm outline-none"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Tìm cả công trình đã xong"
                  aria-label="Tìm công trình"
                />
              </label>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 pb-3" aria-label="Danh sách công trình theo khách hàng">
              {visible.length === 0 ? <p className="px-3 py-3 text-sm text-slate-500">Không thấy tên này.</p> : null}
              {customerGroups(visible).map(([customer, rows]) => {
                const selectedName = (projects.find((item) => item.name === selected)?.customer || "").trim() || "Chưa gắn khách hàng";
                const active = openCustomer || selectedName;
                const open = query.trim() ? true : active === customer && openCustomer !== "__none__";
                return (
                <section key={customer} className="overflow-hidden rounded-xl bg-slate-50">
                  <button type="button" onClick={() => setOpenCustomer(open ? "__none__" : customer)} className="flex min-h-11 w-full items-center px-3 text-left text-sm font-semibold text-slate-800">
                    {customer}
                    <span className="ml-2 text-xs font-medium text-slate-500">{rows.length}</span>
                  </button>
                  {open ? <ul>
                    {rows.map((project) => {
                      const on = project.name === selected;
                      const pending = progressById[project.name]?.pending_count || 0;
                      return (
                        <li key={project.name}>
                          <button
                            type="button"
                            aria-pressed={on}
                            onClick={() => choose(project.name)}
                            className={`flex min-h-11 w-full items-start gap-2 px-3 py-2 text-left ${on ? "bg-[#EA580C] text-[#111111]" : "text-slate-900"}`}
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm leading-5 font-semibold break-words">{project.project_name || project.name}</span>
                              <span className={`mt-0.5 block text-xs leading-5 break-words ${on ? "text-[#431407]" : "text-slate-600"}`}>
                                {project.phase_label || projectStatusLabel(project.status)}
                              </span>
                            </span>
                            {pending > 0 ? (
                              <span className={`mt-0.5 shrink-0 rounded-full px-1.5 text-xs font-semibold ${on ? "bg-[#111111] text-white" : "bg-[#FFF7ED] text-[#9A3412]"}`}>
                                {pending}
                              </span>
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul> : null}
                </section>
                );
              })}
            </div>
          </aside>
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

function ProjectPane({
  project,
  live,
  access,
}: {
  project: ProjectRow;
  live?: ProjectProgressRow;
  access: Access | null;
}) {
  const code = encodeURIComponent(project.name);
  const pct = projectPercent(project);
  const dates = [project.expected_start_date, project.expected_end_date].filter(Boolean).map((value) => String(value).slice(0, 10));
  const groups = DOORS.filter((group) => !group.adminOnly || access?.role === "admin");

  return (
    <div className="space-y-4">
      <header className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl leading-snug font-bold break-words text-slate-900">{project.project_name || project.name}</h2>
            <p className="mt-1 text-sm leading-5 break-words text-slate-600">
              {project.name}
              {project.customer ? ` · ${project.customer}` : ""}
              {dates.length ? ` · ${dates.join(" → ")}` : ""}
            </p>
          </div>
          <span className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-semibold ${statusTone(project.phase_code || project.status)}`}>
            {project.phase_label || projectStatusLabel(project.status)}
          </span>
        </div>
        <div className="mt-4">
          <Progress value={pct} label={`Tiến độ ${progressLabel(project.progress_source)}`} />
        </div>
      </header>
      {groups.map((group) => (
        <section key={group.title} className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{group.title}</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {group.items.map((item) => {
              const Icon = item.icon;
              const allowed = access ? canOpenPath(access.role, access.duties, item.gate) : item.gate === "/project";
              const stat = allowed ? item.stat?.(project, live) : "Chưa được phân quyền";
              const body = (
                <>
                  <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${allowed ? item.tone : "bg-slate-200 text-slate-500"}`}>
                    <Icon className="size-5" aria-hidden strokeWidth={1.75} />
                  </span>
                  <span className="min-w-0">
                    <span className={`block font-semibold ${allowed ? "text-slate-900" : "text-slate-600"}`}>{item.label}</span>
                    <span className="mt-0.5 block text-sm leading-5 text-slate-600">{item.detail}</span>
                    {stat ? <span className={`mt-1 block text-xs font-semibold ${allowed ? "text-slate-800" : "text-slate-500"}`}>{stat}</span> : null}
                  </span>
                </>
              );
              return (
                <li key={item.label}>
                  {allowed ? (
                    <Link href={item.href(code)} className="flex min-h-24 gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200 hover:ring-slate-400">
                      {body}
                    </Link>
                  ) : (
                    <div className="flex min-h-24 gap-3 rounded-2xl bg-slate-100 p-3" aria-disabled="true" aria-label={`${item.label}. Chưa được phân quyền`}>
                      {body}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
