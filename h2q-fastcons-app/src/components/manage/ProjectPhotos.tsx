"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { ledgerHref } from "@/components/manage/ProjectLinks";
import { ErrorBanner } from "@/components/ui/ErrorBanner";

type Shot = { id: string; url: string; date: string; title: string };

function Grid({ shots }: { shots: Shot[] }) {
  if (!shots.length) return <p className="text-sm text-slate-500">Chưa có ảnh.</p>;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {shots.map((shot) => (
        <a key={shot.id} href={shot.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shot.url} alt={shot.title} loading="lazy" decoding="async" className="aspect-square w-full object-cover" />
          <span className="block truncate px-2 py-1 text-xs text-slate-500">{shot.date} · {shot.title}</span>
        </a>
      ))}
    </div>
  );
}

export function ProjectPhotos({ code }: { code: string }) {
  const [survey, setSurvey] = useState<Shot[]>([]);
  const [done, setDone] = useState<Shot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      Promise.all([
        fetch(`/api/documents?project=${encodeURIComponent(code)}`, { credentials: "include" }).then(async (response) => {
          if (!response.ok) return [] as { id: string; title: string; file_url: string; taken_on: string; kind: string }[];
          const body = (await response.json().catch(() => ({}))) as { rows?: { id: string; title: string; file_url: string; taken_on: string; kind: string }[] };
          return body.rows || [];
        }),
        fetch(`/api/projects/${encodeURIComponent(code)}/opening`, { credentials: "include" }).then(async (response) => {
          if (!response.ok) return [] as { title?: string; file_url: string }[];
          const body = (await response.json().catch(() => ({}))) as { photos?: { title?: string; file_url: string }[] };
          return body.photos || [];
        }),
      ]).then(([rows, opening]) => {
        const asShot = (row: { id?: string; title?: string; file_url: string; taken_on?: string }, index: number): Shot => ({
          id: row.id || `${row.file_url}-${index}`,
          url: row.file_url,
          date: String(row.taken_on || "").slice(0, 10),
          title: row.title || "Ảnh",
        });
        const before = [
          ...opening.map((row, index) => asShot(row, index)),
          ...rows.filter((row) => row.kind === "hien_trang").map((row) => asShot(row, 0)),
        ];
        const seen = new Set<string>();
        setSurvey(before.filter((shot) => {
          if (!shot.url || seen.has(shot.url)) return false;
          seen.add(shot.url);
          return true;
        }));
        setDone(rows.filter((row) => row.kind === "cong_trinh").map((row) => asShot(row, 0)));
      }).catch((err: unknown) => setError(err instanceof Error ? err.message : "Không tải được ảnh.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [code]);

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở ảnh…</p>;

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-950">Khảo sát, trước khi thi công</h2>
        <Grid shots={survey} />
      </section>
      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-950">Sau thi công, khi hoàn thành</h2>
          <Link href={ledgerHref(code, "hoan-thanh")} className="inline-flex min-h-11 items-center text-sm font-semibold text-[#9A3412]">Cập nhật ảnh</Link>
        </div>
        <Grid shots={done} />
      </section>
    </div>
  );
}
