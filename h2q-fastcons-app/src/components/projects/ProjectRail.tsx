"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronRight, Folder, FolderOpen, Search } from "lucide-react";
import type { ProjectRow } from "@/lib/domain/types";
import { getJson, peek } from "@/lib/api/cache";
import { screenHref } from "@/lib/construction/screens";
import { projectShelfRank } from "@/lib/construction/rules";
import { folderTone, rowWash } from "@/lib/construction/list-tone";

const PROJECTS_URL = "/api/projects?all=1&lite=1";

function cachedProjects(): ProjectRow[] {
  const hit = peek(PROJECTS_URL);
  if (!hit || hit.status < 200 || hit.status >= 300) return [];
  const body = hit.body as { projects?: ProjectRow[] };
  return body.projects || [];
}

function closedProject(project: ProjectRow) {
  return project.phase_code === "xong" || project.phase_code === "huy";
}

function projectStamp(project: ProjectRow) {
  const raw = closedProject(project)
    ? project.expected_end_date || project.expected_start_date
    : project.expected_start_date || project.expected_end_date;
  return (raw || "").slice(0, 10);
}

function compareProjects(a: ProjectRow, b: ProjectRow) {
  const bucket = Number(closedProject(a)) - Number(closedProject(b));
  if (bucket) return bucket;
  const stamp = projectStamp(b).localeCompare(projectStamp(a));
  if (stamp) return stamp;
  return (a.project_name || a.name).localeCompare(b.project_name || b.name, "vi");
}

function customerGroups(rows: ProjectRow[]) {
  const map = new Map<string, ProjectRow[]>();
  for (const project of rows) {
    const key = project.customer?.trim() || "Chưa gắn khách hàng";
    map.set(key, [...(map.get(key) || []), project]);
  }
  const entries = [...map.entries()].map(([customer, group]) => [customer, [...group].sort(compareProjects)] as [string, ProjectRow[]]);
  entries.sort((a, b) => {
    const rank = Math.min(...a[1].map((row) => projectShelfRank(row.phase_code))) - Math.min(...b[1].map((row) => projectShelfRank(row.phase_code)));
    return rank || a[0].localeCompare(b[0], "vi");
  });
  return entries;
}

function vnDay(value?: string | null) {
  const day = (value || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "";
  const [year, month, date] = day.split("-");
  return `${date}/${month}/${year}`;
}

function projectWhen(project: ProjectRow) {
  const start = vnDay(project.expected_start_date);
  const end = vnDay(project.expected_end_date);
  if (start && end) return `${start} – ${end}`;
  return start || end || "Chưa có ngày";
}

function projectState(project: ProjectRow) {
  if (project.phase_code === "xong") return "Đã xong";
  if (project.phase_code === "huy") return "Đã hủy";
  if (project.phase_code === "tam_dung") return "Tạm dừng";
  if (project.phase_code === "thuc_dia") return "Thực địa";
  if (project.phase_code === "sap_bat_dau" || project.phase_code === "chuan_bi" || project.phase_code === "cho_valid") return "Sắp chạy";
  return "Đang chạy";
}

function stateChip(project: ProjectRow, selected: boolean) {
  if (selected) return "bg-[#111111] text-white";
  if (project.phase_code === "xong") return "bg-emerald-100 text-emerald-800";
  if (project.phase_code === "tam_dung" || project.phase_code === "huy") return "bg-slate-200 text-slate-700";
  return "bg-blue-100 text-blue-800";
}

export function ProjectRail({ code }: { code: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [projects, setProjects] = useState<ProjectRow[]>(() => cachedProjects());
  const [rail, setRail] = useState(false);
  const [query, setQuery] = useState("");
  const [openCustomer, setOpenCustomer] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void getJson(PROJECTS_URL).then((entry) => {
        const body = (entry.body || {}) as { projects?: ProjectRow[] };
        if (entry.ok) setProjects(body.projects || []);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return projects;
    return projects.filter((project) => (
      `${project.project_name || ""} ${project.name} ${project.customer || ""}`.toLowerCase().includes(text)
    ));
  }, [projects, query]);

  const current = projects.find((project) => project.name === code);
  const currentCustomer = current?.customer?.trim() || "Chưa gắn khách hàng";

  function choose(next: string) {
    setRail(false);
    if (pathname.startsWith("/project/")) {
      const tail = pathname.replace(/^\/project\/[^/]+/, "");
      router.replace(`/project/${encodeURIComponent(next)}${tail}`);
      return;
    }
    if (/^\/manage\/[^/]+/.test(pathname)) {
      const tab = new URLSearchParams(window.location.search).get("tab");
      const nextUrl = `/manage/${encodeURIComponent(next)}`;
      router.replace(tab && tab !== "so" ? `${nextUrl}?tab=${encodeURIComponent(tab)}` : nextUrl);
      return;
    }
    const stayed = screenHref(pathname, next);
    router.replace(stayed === pathname ? screenHref("/dashboard", next) : stayed);
  }

  if (!projects.length) return null;

  return (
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
        className="glass-bar absolute top-1/2 right-0 z-10 flex h-36 w-11 -translate-y-1/2 items-center justify-center rounded-l-xl border text-xs font-semibold text-[#9A3412]"
      >
        <span className="[writing-mode:vertical-rl]">Công trình</span>
      </button>
      <aside className={`glass-bar absolute inset-y-0 right-11 w-[26rem] max-w-[calc(100vw-2.75rem)] flex-col border-l shadow-lg ${rail ? "flex" : "hidden"}`}>
        <div className="px-3 pt-3 pb-2">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Khách hàng</p>
          <label className="mt-2 flex items-center gap-2 rounded-xl bg-white px-2 ring-1 ring-slate-200">
            <Search className="size-4 shrink-0 text-slate-500" aria-hidden />
            <input
              className="min-h-11 w-full bg-transparent text-sm outline-none"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm khách hàng hoặc công trình"
              aria-label="Tìm công trình"
            />
          </label>
        </div>
        <nav className="min-h-0 flex-1 space-y-3 overflow-y-auto px-2 pb-3" aria-label="Danh sách công trình theo khách hàng">
          {visible.length === 0 ? <p className="px-3 py-3 text-sm text-slate-500">Không thấy tên này.</p> : null}
          {customerGroups(visible).map(([customer, rows], index) => {
            const open = Boolean(query.trim()) || (openCustomer ? openCustomer === customer : Boolean(code) && currentCustomer === customer);
            const tone = folderTone(index);
            const running = rows.filter((project) => !closedProject(project));
            const done = rows.filter((project) => closedProject(project));
            const bands = [
              running.length ? { key: "running", label: "Đang chạy", rows: running } : null,
              done.length ? { key: "done", label: "Đã xong", rows: done } : null,
            ].filter((band): band is { key: string; label: string; rows: ProjectRow[] } => Boolean(band));
            return (
              <section key={customer}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenCustomer(open ? "__none__" : customer)}
                  className={`flex min-h-12 w-full items-center gap-2 rounded-xl px-3 py-2 text-left ring-1 ring-black/10 ${tone.head}`}
                >
                  <ChevronRight className={`size-5 shrink-0 ${open ? "rotate-90" : ""}`} aria-hidden />
                  {open ? <FolderOpen className="size-5 shrink-0" aria-hidden /> : <Folder className="size-5 shrink-0" aria-hidden />}
                  <span className="min-w-0 flex-1 text-base leading-5 font-black break-words uppercase">{customer}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${tone.chip}`}>{rows.length}</span>
                </button>
                {open ? (
                  <div className={`mt-1.5 mb-1 ml-12 space-y-2 border-l-4 py-1 pl-3 ${tone.line}`}>
                    {bands.map((band) => (
                      <div key={band.key}>
                        <p className="px-1 pb-1 text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">{band.label}</p>
                        <ul className="space-y-1.5">
                          {band.rows.map((project, rowIndex) => {
                            const on = project.name === code;
                            return (
                              <li key={project.name}>
                                <button
                                  type="button"
                                  aria-pressed={on}
                                  onClick={() => choose(project.name)}
                                  className={`w-full rounded-xl px-3 py-2 text-left ring-1 ring-slate-200 ${on ? "bg-[#EA580C] text-[#111111]" : `${rowWash(rowIndex)} text-slate-900`}`}
                                >
                                  <span className="block text-sm leading-5 font-bold break-words">{project.project_name || project.name}</span>
                                  <span className={`mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-xs leading-5 ${on ? "text-[#431407]" : "text-slate-600"}`}>
                                    <span className="whitespace-nowrap">{projectWhen(project)}</span>
                                    <span className={`rounded-full px-2 py-0.5 font-bold whitespace-nowrap ${stateChip(project, on)}`}>{projectState(project)}</span>
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>
            );
          })}
        </nav>
      </aside>
    </div>
  );
}
