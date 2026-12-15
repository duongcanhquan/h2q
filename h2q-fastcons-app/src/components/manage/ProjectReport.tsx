"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { ledgerHref } from "@/components/manage/ProjectLinks";

type Day = { date: string; issues: string[]; lines: { task: string }[] };
type Project = { name?: string; project_name?: string; customer?: string | null; status?: string; expected_start_date?: string | null; expected_end_date?: string | null; summary_note?: string };

export function ProjectReport({ code }: { code: string }) {
  const [project, setProject] = useState<Project | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [issues, setIssues] = useState(0);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      Promise.all([
        fetch(`/api/diaries?project=${encodeURIComponent(code)}&all=1`, { credentials: "include" }).then(async (response) => {
          const body = (await response.json().catch(() => ({}))) as { message?: string; days?: Day[]; summary?: { issues: number } };
          if (!response.ok) throw new Error(body.message || "Không tải được báo cáo.");
          return body;
        }),
        fetch(`/api/projects/${encodeURIComponent(code)}`, { credentials: "include" }).then(async (response) => {
          const body = (await response.json().catch(() => ({}))) as Project;
          return response.ok ? body : null;
        }),
      ]).then(([report, info]) => {
        const list = report.days || [];
        setDays(list);
        setIssues(report.summary?.issues || list.filter((day) => day.issues.length).length);
        setProject(info);
        setNote(info?.summary_note || "");
        setSaved(info?.summary_note || "");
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
      setError(body.message || "Không lưu được báo cáo.");
      return;
    }
    setSaved(note);
  }

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở báo cáo…</p>;

  const issueLines = days.flatMap((day) => day.issues.map((text) => ({ date: day.date, text }))).slice(0, 6);

  return (
    <div className="space-y-3">
      {error ? <ErrorBanner message={error} /> : null}
      <section className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
        <h2 className="text-base font-semibold text-slate-950">{project?.project_name || project?.name || code}</h2>
        <p className="mt-1 text-sm text-slate-600">
          {[project?.customer, project?.status, days.length ? `${days.length} ngày đã ghi` : "Chưa có ngày", issues ? `${issues} ngày có vấn đề` : "Chưa thấy vấn đề"].filter(Boolean).join(" · ")}
        </p>
      </section>
      <section className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
        <h3 className="text-sm font-semibold text-slate-950">Vấn đề</h3>
        {issueLines.map((item) => <p key={`${item.date}-${item.text}`} className="mt-1 text-sm text-slate-800">{item.date}: {item.text}</p>)}
        {issueLines.length === 0 ? <p className="mt-1 text-sm text-slate-500">Chưa ghi vấn đề.</p> : null}
      </section>
      <form className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200" onSubmit={(event) => void onSave(event)}>
        <h3 className="text-sm font-semibold text-slate-950">Nhận xét chung</h3>
        <textarea className="field min-h-20" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Tiến độ, việc đã xong, việc còn lại." />
        <button className="btn btn-primary text-sm" disabled={note === saved}>Lưu báo cáo</button>
      </form>
      <p className="text-sm text-slate-700">
        <Link href={ledgerHref(code, "nhat-ky")} className="inline-flex min-h-11 items-center font-semibold text-[#9A3412]">Nhật ký từng ngày{days.length ? ` · ${days.length} ngày` : ""}</Link>
      </p>
    </div>
  );
}
