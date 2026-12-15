"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";

type Line = { task: string; note: string; quantity: number | null };
type Day = { date: string; weather: string; site: string; safety: string; lines: Line[]; issues: string[]; photos: string[] };

export function ProjectJournal({ code }: { code: string }) {
  const [days, setDays] = useState<Day[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetch(`/api/diaries?project=${encodeURIComponent(code)}&all=1`, { credentials: "include" })
        .then(async (response) => {
          const body = (await response.json().catch(() => ({}))) as { message?: string; days?: Day[] };
          if (!response.ok) throw new Error(body.message || "Không tải được nhật ký.");
          setDays(body.days || []);
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : "Không tải được nhật ký."))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [code]);

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở nhật ký…</p>;

  return (
    <div className="space-y-2">
      {error ? <ErrorBanner message={error} /> : null}
      <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
        {days.map((day) => (
          <details key={day.date} className="border-b border-slate-100 last:border-0">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 text-sm">
              <span className="font-semibold text-slate-950">{day.date}</span>
              <span className="text-slate-500">{[day.weather, day.lines.length ? `${day.lines.length} việc` : "", day.issues.length ? "sự cố" : ""].filter(Boolean).join(" · ") || "Chưa ghi"}</span>
            </summary>
            <div className="space-y-1 px-3 pb-3">
              {day.lines.map((line, index) => (
                <p key={`${day.date}-${index}`} className="text-sm text-slate-800"><span className="font-semibold">{line.task}.</span> {line.note}{line.quantity ? ` · ${line.quantity}` : ""}</p>
              ))}
              {day.issues.length ? <p className="text-sm text-[#9A3412]">Sự cố: {day.issues.join(" · ")}</p> : null}
              {day.lines.length === 0 && day.issues.length === 0 ? <p className="text-sm text-slate-500">Ngày này chưa ghi việc.</p> : null}
            </div>
          </details>
        ))}
        {days.length === 0 ? <p className="px-3 py-4 text-sm text-slate-500">Chưa có nhật ký ngày nào.</p> : null}
      </section>
    </div>
  );
}
