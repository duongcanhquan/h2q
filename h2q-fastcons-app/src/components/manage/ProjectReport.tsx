"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";

type Line = { task: string; note: string; quantity: number | null };
type Day = {
  date: string;
  weather: string;
  site: string;
  safety: string;
  lines: Line[];
  issues: string[];
  photos: string[];
};

export function ProjectReport({ code }: { code: string }) {
  const [days, setDays] = useState<Day[]>([]);
  const [summary, setSummary] = useState({ days: 0, issues: 0, photos: 0 });
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      Promise.all([
        fetch(`/api/diaries?project=${encodeURIComponent(code)}&all=1`, { credentials: "include" }).then(async (response) => {
          const body = (await response.json().catch(() => ({}))) as { message?: string; days?: Day[]; summary?: { days: number; issues: number; photos: number } };
          if (!response.ok) throw new Error(body.message || "Không tải được báo cáo.");
          return body;
        }),
        fetch(`/api/projects/${encodeURIComponent(code)}`, { credentials: "include" }).then(async (response) => {
          const body = (await response.json().catch(() => ({}))) as { summary_note?: string };
          return response.ok ? body.summary_note || "" : "";
        }),
      ]).then(([report, text]) => {
        setDays(report.days || []);
        setSummary(report.summary || { days: 0, issues: 0, photos: 0 });
        setNote(text);
        setSaved(text);
      }).catch((err: unknown) => setError(err instanceof Error ? err.message : "Không tải được báo cáo.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [code]);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setError("");
    const response = await fetch(`/api/projects/${encodeURIComponent(code)}/summary`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    });
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    if (!response.ok) {
      setError(body.message || "Không lưu được báo cáo tổng.");
      return;
    }
    setSaved(note);
  }

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở báo cáo…</p>;

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <section className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
        <p className="text-sm font-semibold text-slate-950">{summary.days} ngày · {summary.issues} sự cố · {summary.photos} ảnh</p>
        <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(event) => void onSave(event)}>
          <textarea className="field min-h-16 min-w-[16rem] flex-1 py-2" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Báo cáo tổng: đã xong, còn lại, cần xử lý." />
          <button className="btn btn-primary text-sm" disabled={note === saved}>Lưu</button>
        </form>
      </section>
      <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
        {days.map((day) => (
          <details key={day.date} className="border-b border-slate-100 last:border-0">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 text-sm">
              <span className="font-semibold text-slate-950">{day.date}</span>
              <span className="text-slate-500">{[day.weather, day.lines.length ? `${day.lines.length} việc` : "", day.issues.length ? "sự cố" : "", day.photos.length ? `${day.photos.length} ảnh` : ""].filter(Boolean).join(" · ") || "Chưa ghi"}</span>
            </summary>
            <div className="space-y-1 px-3 pb-3">
              {day.lines.map((line, index) => (
                <p key={`${day.date}-${index}`} className="text-sm text-slate-800">
                  <span className="font-semibold">{line.task}.</span> {line.note}{line.quantity ? ` · ${line.quantity}` : ""}
                </p>
              ))}
              {day.issues.length ? <p className="text-sm text-[#9A3412]">Sự cố: {day.issues.join(" · ")}</p> : null}
            </div>
          </details>
        ))}
        {days.length === 0 ? <p className="px-3 py-4 text-sm text-slate-500">Chưa có ngày nào được ghi.</p> : null}
      </section>
    </div>
  );
}
