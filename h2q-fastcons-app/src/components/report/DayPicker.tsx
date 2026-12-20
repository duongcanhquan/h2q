"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getJson, peek } from "@/lib/api/cache";
import type { ProjectRow } from "@/lib/domain/types";
import { projectStatusLabel } from "@/components/projects/ProjectCard";
import { rowWash } from "@/lib/construction/list-tone";

const PROJECTS_URL = "/api/projects?lite=1&started=1";

function cached(): ProjectRow[] {
  const hit = peek(PROJECTS_URL);
  if (!hit || hit.status < 200 || hit.status >= 300) return [];
  const body = hit.body as { projects?: ProjectRow[] };
  return body.projects || [];
}

export function DayPicker() {
  const [projects, setProjects] = useState<ProjectRow[]>(() => cached());
  const [message, setMessage] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void getJson(PROJECTS_URL).then((entry) => {
        const body = entry.body as { message?: string; projects?: ProjectRow[] };
        if (!entry.ok) {
          setMessage(body.message || "Không tải được công trình.");
          return;
        }
        setProjects(body.projects || []);
        setMessage("");
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const rows = [...projects].sort((a, b) => {
    const done = (project: ProjectRow) => (project.status === "Completed" ? 1 : 0);
    return done(a) - done(b) || (a.project_name || a.name).localeCompare(b.project_name || b.name, "vi");
  });

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Chọn công trình được giao, rồi bấm Báo cáo ngày để khai báo ngày đang làm.</p>
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      <div className="list-rows grid gap-3 lg:grid-cols-2">
        {rows.map((project, index) => (
          <article key={project.name} className={`rounded-2xl p-4 ring-1 ring-slate-200 ${rowWash(index)}`}>
            <h2 className="text-base font-semibold text-slate-950">{project.project_name || project.name}</h2>
            <p className="mt-1 text-sm text-slate-600">{project.name}{project.customer ? ` · ${project.customer}` : ""} · {projectStatusLabel(project.status)}</p>
            <Link href={`/manage/${encodeURIComponent(project.name)}`} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-[#EA580C] px-4 text-sm font-semibold text-[#111111]">
              Báo cáo ngày
            </Link>
          </article>
        ))}
      </div>
      {rows.length === 0 && !message ? <p className="text-sm text-slate-500">Bạn chưa được giao công trình. Nhờ nhân sự thêm bạn vào công trình rồi quay lại.</p> : null}
    </div>
  );
}
