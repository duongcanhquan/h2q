"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";

type Shot = { url: string; date: string; title: string };

export function ProjectPhotos({ code }: { code: string }) {
  const [shots, setShots] = useState<Shot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      Promise.all([
        fetch(`/api/diaries?project=${encodeURIComponent(code)}&all=1`, { credentials: "include" }).then(async (response) => {
          const body = (await response.json().catch(() => ({}))) as { message?: string; days?: { date: string; photos: string[] }[] };
          if (!response.ok) throw new Error(body.message || "Không tải được ảnh.");
          return body.days || [];
        }),
        fetch(`/api/documents?project=${encodeURIComponent(code)}`, { credentials: "include" }).then(async (response) => {
          if (!response.ok) return [] as { title: string; file_url: string; taken_on: string }[];
          const body = (await response.json().catch(() => ({}))) as { rows?: { title: string; file_url: string; taken_on: string }[] };
          return body.rows || [];
        }),
      ]).then(([days, files]) => {
        const fromDays = days.flatMap((day) => (day.photos || []).map((url) => ({ url, date: day.date, title: "Ảnh ngày" })));
        const fromFiles = files.filter((row) => row.file_url).map((row) => ({ url: row.file_url, date: String(row.taken_on || "").slice(0, 10), title: row.title || "Tài liệu" }));
        const seen = new Set<string>();
        setShots([...fromDays, ...fromFiles].filter((shot) => {
          if (!shot.url || seen.has(shot.url)) return false;
          seen.add(shot.url);
          return true;
        }));
      }).catch((err: unknown) => setError(err instanceof Error ? err.message : "Không tải được ảnh.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [code]);

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở ảnh…</p>;

  return (
    <div className="space-y-3">
      {error ? <ErrorBanner message={error} /> : null}
      <p className="text-sm text-slate-600">{shots.length} ảnh của công trình này</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {shots.map((shot) => (
          <a key={shot.url} href={shot.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shot.url} alt={shot.title} loading="lazy" decoding="async" className="aspect-square w-full object-cover" />
            <span className="block px-2 py-1 text-xs text-slate-500">{shot.date} · {shot.title}</span>
          </a>
        ))}
      </div>
      {shots.length === 0 ? <p className="text-sm text-slate-500">Chưa có ảnh. Ảnh chụp khi lưu ngày công trường sẽ hiện ở đây.</p> : null}
    </div>
  );
}
