"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson } from "@/lib/api/cache";
import { todayInHoChiMinh } from "@/lib/construction/rules";

type Line = { task: string; note: string };
type Day = { date: string; lines: Line[]; issues: string[] };
type Task = { name: string; subject: string; status?: string; is_group?: number };

export function ProjectReport({ code }: { code: string }) {
  const [days, setDays] = useState<Day[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [note, setNote] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [manager, setManager] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const today = todayInHoChiMinh();
      const start = todayInHoChiMinh(new Date(Date.now() - 6 * 86400000));
      setFrom(start);
      setTo(today);
      Promise.all([
        getJson(`/api/diaries?project=${encodeURIComponent(code)}&all=1`),
        getJson(`/api/projects/${encodeURIComponent(code)}/wbs`),
        getJson(`/api/projects/${encodeURIComponent(code)}`),
        getJson("/api/auth/session"),
      ]).then(([diary, wbs, project, session]) => {
        const diaryBody = (diary.body || {}) as { days?: Day[] };
        const wbsBody = (wbs.body || {}) as { tasks?: Task[] };
        const projectBody = (project.body || {}) as { summary_note?: string };
        setDays(diaryBody.days || []);
        setTasks((wbsBody.tasks || []).filter((task) => !task.is_group));
        setNote(projectBody.summary_note || "");
        const who = (session.body || {}) as { app_role?: string; duties?: string[] };
        setManager(who.app_role === "admin" || (who.duties || []).includes("quan_ly"));
      }).catch(() => setError("Không tải được báo cáo tổng.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [code]);

  async function download() {
    setBusy(true);
    setError("");
    setDone("");
    const response = await fetch(`/api/reports/weekly?project=${encodeURIComponent(code)}&from=${from}&to=${to}`, { credentials: "include" });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      setBusy(false);
      setError(body.message || "Không tải được file báo cáo.");
      return;
    }
    const blob = await response.blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${code}-bao-cao-${from}-${to}.xlsx`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1500);
    setBusy(false);
    setDone("Đã tải file báo cáo.");
  }

  async function finish() {
    if (!window.confirm("Báo cáo công trình này đã kết thúc?")) return;
    setBusy(true);
    setError("");
    const response = await fetch(`/api/projects/${encodeURIComponent(code)}/run`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "finish" }),
    });
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    setBusy(false);
    if (!response.ok) {
      setError(body.message || "Không kết thúc được.");
      return;
    }
    setDone("Đã ghi nhận công trình kết thúc.");
  }

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở báo cáo tổng…</p>;

  const openIssues = days.flatMap((day) => day.issues.map((text) => ({ date: day.date, text }))).slice(0, 8);
  const active = tasks.filter((task) => task.status !== "Completed" && task.status !== "Closed");

  return (
    <div className="space-y-3">
      {error ? <ErrorBanner message={error} /> : null}
      {done ? <p className="rounded-2xl bg-[#FFF7ED] px-3 py-2 text-sm text-[#9A3412]">{done}</p> : null}
      <section className="grid gap-2 sm:grid-cols-3">
        <p className="rounded-2xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200"><b>{days.length}</b> ngày đã báo cáo</p>
        <p className="rounded-2xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200"><b>{active.length}</b> hạng mục đang mở</p>
        <p className="rounded-2xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200"><b>{openIssues.length}</b> vấn đề gần nhất</p>
      </section>
      <section className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
        <h2 className="text-sm font-semibold text-slate-950">Hạng mục đang làm</h2>
        {active.slice(0, 12).map((task) => <p key={task.name} className="mt-1 text-sm text-slate-800">{task.subject}</p>)}
        {active.length === 0 ? <p className="mt-1 text-sm text-slate-500">Không còn hạng mục đang mở.</p> : null}
      </section>
      <section className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
        <h2 className="text-sm font-semibold text-slate-950">Vấn đề tồn đọng</h2>
        {openIssues.map((item) => <p key={`${item.date}-${item.text}`} className="mt-1 text-sm text-slate-800">{item.date}: {item.text}</p>)}
        {openIssues.length === 0 ? <p className="mt-1 text-sm text-slate-500">Chưa ghi vấn đề.</p> : null}
        {note ? <p className="mt-2 text-sm text-slate-600">Nhận xét: {note}</p> : null}
      </section>
      <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
        {days.map((day) => (
          <details key={day.date} className="border-b border-slate-100 last:border-0">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between px-3 text-sm">
              <span className="font-semibold">{day.date}</span>
              <span className="text-slate-500">{day.lines.length} việc{day.issues.length ? " · vấn đề" : ""}</span>
            </summary>
            <div className="space-y-1 px-3 pb-3 text-sm">
              {day.lines.map((line, index) => <p key={index}><b>{line.task}.</b> {line.note}</p>)}
              {day.issues.map((issue) => <p key={issue} className="text-[#9A3412]">{issue}</p>)}
            </div>
          </details>
        ))}
      </section>
      {manager ? (
        <section className="space-y-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
          <h2 className="text-sm font-semibold text-slate-950">Xuất báo cáo</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs text-slate-500">Từ
              <input className="field" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className="text-xs text-slate-500">Đến
              <input className="field" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
          </div>
          <button type="button" className="btn btn-primary w-full" disabled={busy || !from || !to} onClick={() => void download()}>Tải file báo cáo</button>
          <button type="button" className="btn btn-secondary w-full" disabled={busy} onClick={() => void finish()}>Kết thúc dự án</button>
        </section>
      ) : null}
    </div>
  );
}
