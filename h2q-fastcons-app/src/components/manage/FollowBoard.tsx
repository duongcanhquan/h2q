"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson } from "@/lib/api/cache";
import { useCarryProject } from "@/lib/construction/use-carry-project";

type Project = { code: string; name: string };
type Day = { date: string; weather: string; notes: string[]; issues: string[]; photos: string[] };
type Photo = { id: string; title: string; file_url: string; taken_on: string; kind: string };

export function FollowBoard({ initialProject = "" }: { initialProject?: string }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState(initialProject);
  const [days, setDays] = useState<Day[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useCarryProject(project);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      Promise.all([getJson("/api/projects?all=1&lite=1"), getJson("/api/auth/session")])
        .then(([list, session]) => {
          const body = (list.body || {}) as { projects?: { name: string; project_name?: string }[] };
          const who = (session.body || {}) as { app_role?: string };
          setAdmin(who.app_role === "admin");
          setProjects((body.projects || []).map((row) => ({ code: row.name, name: row.project_name || row.name })));
        })
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được danh sách."))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!project || !admin) return;
    const timer = window.setTimeout(() => {
      setError("");
      void fetch(`/api/reports/follow?project=${encodeURIComponent(project)}`, { credentials: "include" })
        .then(async (response) => {
          const body = (await response.json().catch(() => ({}))) as { message?: string; days?: Day[]; photos?: Photo[] };
          if (!response.ok) throw new ApiError(body.message || "Không tải được báo cáo.", response.status);
          setDays(body.days || []);
          setPhotos(body.photos || []);
        })
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được báo cáo."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [project, admin]);

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang lọc báo cáo…</p>;
  if (!admin) return <p className="rounded-2xl bg-white px-4 py-3 text-sm text-slate-700 ring-1 ring-slate-200">Báo cáo theo dõi chỉ admin dùng.</p>;

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <div className="flex flex-wrap items-center gap-2">
        {initialProject ? null : (
          <select className="field max-w-md text-sm" value={project} onChange={(event) => setProject(event.target.value)}>
            <option value="">Chọn công trình</option>
            {projects.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}
          </select>
        )}
        {project ? <a className="btn btn-secondary text-sm" href={`/api/reports/follow?project=${encodeURIComponent(project)}&format=xlsx`}>Xuất Excel</a> : null}
      </div>
      {project ? (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(16rem,0.8fr)]">
          <section className="space-y-3">
            {days.map((day) => (
              <article key={day.date} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <h3 className="font-semibold text-slate-950">{day.date}{day.weather ? ` · ${day.weather}` : ""}</h3>
                {day.notes.map((note) => <p key={note} className="mt-2 text-sm text-slate-700">{note}</p>)}
                {day.issues.length ? <p className="mt-2 text-sm text-[#9A3412]">Vấn đề: {day.issues.join(" · ")}</p> : null}
                {day.photos.length ? <p className="mt-1 text-xs text-slate-500">{day.photos.length} ảnh trong báo cáo ngày</p> : null}
              </article>
            ))}
            {days.length === 0 ? <p className="text-sm text-slate-500">Công trình này chưa có báo cáo ngày.</p> : null}
          </section>
          <aside className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h3 className="font-semibold text-slate-950">Ảnh thực địa</h3>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {photos.map((photo) => (
                <a key={photo.id} href={photo.file_url} target="_blank" rel="noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.file_url} alt={photo.title} loading="lazy" decoding="async" className="h-24 w-full rounded-lg object-cover" />
                  <span className="mt-1 block text-xs text-slate-500">{photo.kind === "hien_trang" ? "Hiện trạng" : "Tiến độ"} · {String(photo.taken_on).slice(0, 10)}</span>
                </a>
              ))}
            </div>
            {photos.length === 0 ? <p className="mt-2 text-sm text-slate-500">Chưa có ảnh hiện trạng hoặc ảnh báo cáo.</p> : null}
          </aside>
        </div>
      ) : <p className="text-sm text-slate-600">Chọn một công trình trong sổ để xem báo cáo và ảnh.</p>}
    </div>
  );
}
