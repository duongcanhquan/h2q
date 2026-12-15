"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  Calculator,
  CalendarRange,
  Clock,
  CheckSquare,
  ClipboardList,
  FileSignature,
  FolderKanban,
  LayoutDashboard,
  Package,
  PlusCircle,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  Wallet,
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

const DOORS: { title: string; items: Door[] }[] = [
  {
    title: "Hiện trường",
    items: [
      {
        label: "Nhật ký",
        detail: "Việc trong một ngày",
        icon: BookOpen,
        href: (code) => `/project/${code}/diary`,
        gate: "/project",
        tone: "bg-amber-500 text-slate-950",
      },
      {
        label: "Phiếu hiện trường",
        detail: "Gửi số đã làm hoặc nghiệm thu",
        icon: ClipboardList,
        href: (code) => `/project/${code}/report`,
        gate: "/project",
        tone: "bg-slate-900 text-white",
        stat: (_project, live) =>
          live
            ? `Đã duyệt ${live.synced_count} · chờ ${live.pending_count} · từ chối ${live.failed_count}`
            : "Chưa có phiếu được ghi nhận.",
      },
      {
        label: "Tiến độ",
        detail: "Ngày làm thực tế",
        icon: CalendarRange,
        href: (code) => `/schedule?project=${code}`,
        gate: "/schedule",
        tone: "bg-slate-900 text-white",
        stat: (project) => `${projectPercent(project)}% ${progressLabel(project.progress_source)}`,
      },
      {
        label: "Chấm công",
        detail: "Giờ vào, giờ ra, tăng ca",
        icon: Clock,
        href: (code) => `/attendance?project=${code}`,
        gate: "/attendance",
        tone: "bg-slate-900 text-white",
      },
    ],
  },
  {
    title: "Theo dõi",
    items: [
      {
        label: "Dự toán",
        detail: "Lần giá kế hoạch",
        icon: Calculator,
        href: (code) => `/estimate?project=${code}`,
        gate: "/estimate",
        tone: "bg-blue-700 text-white",
      },
      {
        label: "Báo cáo",
        detail: "Số đã chốt",
        icon: BarChart3,
        href: (code) => `/cost?project=${code}`,
        gate: "/cost",
        tone: "bg-blue-700 text-white",
      },
      {
        label: "Phát sinh",
        detail: "Việc ngoài phạm vi",
        icon: PlusCircle,
        href: (code) => `/changes?project=${code}`,
        gate: "/changes",
        tone: "bg-blue-700 text-white",
      },
      {
        label: "Giao thầu",
        detail: "Hợp đồng thầu phụ",
        icon: FileSignature,
        href: (code) => `/contracts?project=${code}`,
        gate: "/contracts",
        tone: "bg-blue-700 text-white",
      },
      {
        label: "Gói việc",
        detail: "Nhóm đầu việc",
        icon: Package,
        href: (code) => `/packages?project=${code}`,
        gate: "/packages",
        tone: "bg-blue-700 text-white",
      },
      {
        label: "Sổ công trình",
        detail: "Hạng mục và khối lượng",
        icon: LayoutDashboard,
        href: (code) => `/manage/${code}`,
        gate: "/manage",
        tone: "bg-blue-700 text-white",
      },
    ],
  },
  {
    title: "Kiểm soát",
    items: [
      {
        label: "Duyệt phiếu",
        detail: "Duyệt số đã làm hoặc nghiệm thu",
        icon: CheckSquare,
        href: () => "/approvals",
        gate: "/approvals",
        tone: "bg-emerald-700 text-white",
        stat: (_project, live) => (live ? `${live.pending_count} phiếu chờ của công trình này` : "Chưa thấy phiếu chờ."),
      },
      {
        label: "Điều hành đội",
        detail: "Đội, máy, người có mặt",
        icon: ShieldCheck,
        href: (code) => `/control?project=${code}`,
        gate: "/control",
        tone: "bg-emerald-700 text-white",
      },
    ],
  },
  {
    title: "Tiền",
    items: [
      {
        label: "Thanh toán",
        detail: "Hồ sơ sau nghiệm thu",
        icon: Wallet,
        href: (code) => `/payments?project=${code}`,
        gate: "/payments",
        tone: "bg-slate-700 text-white",
      },
      {
        label: "Sổ quỹ",
        detail: "Thu chi công trình",
        icon: Wallet,
        href: (code) => `/cash?book=${code}`,
        gate: "/cash",
        tone: "bg-slate-700 text-white",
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
      return projects[0].name;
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
    if (!text) return projects;
    return projects.filter((project) =>
      `${project.project_name || ""} ${project.name}`.toLowerCase().includes(text),
    );
  }, [projects, query]);

  const current = projects.find((project) => project.name === selected) || null;

  function choose(code: string) {
    setSelected(code);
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
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_25.5rem]">
          <section className="min-w-0" aria-live="polite">
            {current ? <ProjectPane project={current} live={progressById[current.name]} access={access} /> : null}
          </section>
          <aside className="order-first rounded-2xl bg-slate-200/70 p-2 ring-1 ring-slate-200 lg:sticky lg:top-4 lg:order-last lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <div className="px-2 pt-1 pb-2">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Công trình</p>
              <label className="mt-2 flex items-center gap-2 rounded-xl bg-white px-2 ring-1 ring-slate-200">
                <Search className="size-4 shrink-0 text-slate-500" aria-hidden />
                <input
                  className="min-h-11 w-full bg-transparent text-base outline-none"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Tìm tên"
                  aria-label="Tìm công trình"
                />
              </label>
            </div>
            <ul className="overflow-hidden rounded-xl" aria-label="Danh sách công trình">
              {visible.length === 0 ? <li className="bg-white px-3 py-3 text-base text-slate-500">Không thấy tên này.</li> : null}
              {visible.map((project, index) => {
                const on = project.name === selected;
                const pending = progressById[project.name]?.pending_count || 0;
                const stripe = index % 2 === 0 ? "bg-slate-200" : "bg-white";
                return (
                  <li key={project.name}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => choose(project.name)}
                      className={`flex w-full min-h-[4.5rem] items-start gap-2 px-3 py-2.5 text-left ${on ? "bg-slate-900 text-white" : `${stripe} text-slate-900`}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-xl leading-snug font-semibold break-words">{project.project_name || project.name}</span>
                        {project.project_name && project.project_name !== project.name ? (
                          <span className={`mt-0.5 block text-sm leading-snug break-words ${on ? "text-slate-300" : "text-slate-600"}`}>{project.name}</span>
                        ) : null}
                      </span>
                      {pending > 0 ? (
                        <span className={`mt-1 shrink-0 rounded-full px-2 py-0.5 text-sm font-semibold ${on ? "bg-amber-400 text-slate-950" : "bg-amber-100 text-amber-900"}`}>
                          {pending}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      ) : null}
    </div>
  );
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
  const groups = DOORS;

  return (
    <div className="space-y-2">
      <header className="rounded-2xl bg-white px-3 py-2 ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-2">
          <h2 className="min-w-0 text-base leading-snug font-bold break-words text-slate-900">{project.project_name || project.name}</h2>
          <span className={`shrink-0 rounded-lg px-2 py-0.5 text-xs font-semibold ${statusTone(project.status)}`}>
            {projectStatusLabel(project.status)}
          </span>
        </div>
        <p className="text-xs text-slate-600">
          {project.name}
          {project.customer ? ` · ${project.customer}` : ""}
          {dates.length ? ` · ${dates.join(" → ")}` : ""}
          {` · ${pct}% ${progressLabel(project.progress_source)}`}
        </p>
        <Progress value={pct} className="mt-1" />
      </header>
      {groups.map((group) => (
        <section key={group.title}>
          <h3 className="mb-1 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{group.title}</h3>
          <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 xl:grid-cols-6">
            {group.items.map((item) => {
              const Icon = item.icon;
              const allowed = access ? canOpenPath(access.role, access.duties, item.gate) : item.gate === "/project";
              const waiting = item.label === "Phiếu hiện trường" ? live?.pending_count || 0 : 0;
              const body = (
                <>
                  <span className={`relative flex size-8 items-center justify-center rounded-lg ${allowed ? item.tone : "bg-slate-200 text-slate-400"}`}>
                    <Icon className="size-4" aria-hidden />
                    {waiting > 0 ? <span className="absolute -top-1.5 -right-1.5 min-w-4 rounded-full bg-amber-400 px-1 text-[10px] leading-4 font-semibold text-slate-950">{waiting}</span> : null}
                  </span>
                  <span className="text-xs leading-tight font-semibold">{item.label}</span>
                  <span className={`text-[10px] leading-tight ${allowed ? "text-slate-500" : "font-semibold text-slate-500"}`}>{allowed ? item.detail : "Chưa được phân quyền"}</span>
                </>
              );
              return (
                <li key={item.label}>
                  {allowed ? (
                    <Link href={item.href(code)} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl bg-white px-1 py-1.5 text-center text-slate-900 ring-1 ring-slate-200 hover:ring-slate-400">
                      {body}
                    </Link>
                  ) : (
                    <div className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl bg-slate-100 px-1 py-1.5 text-center text-slate-500" aria-disabled="true" aria-label={`${item.label}. Chưa được phân quyền`}>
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
