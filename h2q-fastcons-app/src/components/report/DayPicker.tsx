"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { getJson, peek } from "@/lib/api/cache";
import type { ProjectRow } from "@/lib/domain/types";
import { projectStatusLabel } from "@/components/projects/ProjectCard";
import { foldSearch } from "@/lib/construction/supplier-catalog";
import { rowWash } from "@/lib/construction/list-tone";

const PROJECTS_URL = "/api/projects?lite=1&started=1";

function cached(): ProjectRow[] {
  const hit = peek(PROJECTS_URL);
  if (!hit || hit.status < 200 || hit.status >= 300) return [];
  const body = hit.body as { projects?: ProjectRow[] };
  return body.projects || [];
}

export function DayPicker() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectRow[]>(() => cached());
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (projects.length === 1) router.replace(`/manage/${encodeURIComponent(projects[0].name)}`);
  }, [projects, router]);

  useEffect(() => {
    void getJson(PROJECTS_URL).then((entry) => {
      const body = entry.body as { message?: string; projects?: ProjectRow[] };
      if (!entry.ok) {
        setMessage(body.message || "Không tải được công trình.");
        return;
      }
      const list = body.projects || [];
      setProjects(list);
      setMessage("");
      if (list.length === 1) router.replace(`/manage/${encodeURIComponent(list[0].name)}`);
    });
  }, [router]);

  const rows = useMemo(() => {
    const needle = foldSearch(query);
    return [...projects]
      .filter((project) => !needle || foldSearch(`${project.project_name || ""} ${project.name} ${project.customer || ""}`).includes(needle))
      .sort((a, b) => {
        const done = (project: ProjectRow) => (project.status === "Completed" ? 1 : 0);
        return done(a) - done(b) || (a.project_name || a.name).localeCompare(b.project_name || b.name, "vi");
      });
  }, [projects, query]);

  return (
    <div className="space-y-3">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      <label className="flex items-center gap-2 rounded-2xl bg-white px-3 ring-1 ring-slate-200">
        <Search className="size-5 shrink-0 text-slate-500" aria-hidden />
        <input className="min-h-12 w-full bg-transparent text-base outline-none" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm công trình" aria-label="Tìm công trình" />
      </label>
      <div className="grid gap-2">
        {rows.map((project, index) => (
          <Link key={project.name} href={`/manage/${encodeURIComponent(project.name)}`} className={`flex min-h-16 items-center rounded-2xl px-4 py-3 ring-1 ring-slate-200 ${rowWash(index)}`}>
            <span className="min-w-0">
              <span className="block text-base font-semibold text-slate-950">{project.project_name || project.name}</span>
              <span className="mt-0.5 block text-sm text-slate-600">{project.customer || project.name} · {projectStatusLabel(project.status)}</span>
            </span>
          </Link>
        ))}
      </div>
      {rows.length === 0 && !message ? <p className="text-sm text-slate-500">{query ? "Không thấy công trình này." : "Bạn chưa được giao công trình. Nhờ nhân sự thêm bạn vào công trình rồi quay lại."}</p> : null}
    </div>
  );
}
