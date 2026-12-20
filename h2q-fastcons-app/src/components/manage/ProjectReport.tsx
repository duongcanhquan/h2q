"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson } from "@/lib/api/cache";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { dayBars, taskSplit, valueProgress } from "@/lib/construction/chart-series";
import { DayColumns, SplitMeter } from "@/components/ui/charts";

type Line = { task: string; note: string };
type Day = { date: string; lines: Line[]; issues: string[]; labour?: number };
type Task = { name: string; subject: string; status?: string; actual_end?: string | null; is_group?: number };
type Boq = { planned_qty?: number; rate?: number; executed_qty?: number; actual_qty?: number };

export function ProjectReport({ code }: { code: string }) {
  const [days, setDays] = useState<Day[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [boq, setBoq] = useState<Boq[]>([]);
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
        const wbsBody = (wbs.body || {}) as { tasks?: Task[]; boq_items?: Boq[] };
        const projectBody = (project.body || {}) as { summary_note?: string };
        setDays(diaryBody.days || []);
        setTasks(wbsBody.tasks || []);
        setBoq(wbsBody.boq_items || []);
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

  const openIssues = days.flatMap((day) => day.issues.map((text) => ({ date: day.date, text })));
  const split = taskSplit(tasks);
  const active = tasks.filter((task) => !task.is_group && !task.actual_end && task.status !== "Completed" && task.status !== "Closed");
  const planned = valueProgress(boq);
  const hasRates = boq.some((item) => Number(item.rate) > 0);
  const bars = dayBars(days);
  const shownActive = active.slice(0, 16);
  const shownIssues = openIssues.slice(0, 12);

  return (
    <div className="space-y-4">
      <section className="grid min-w-0 items-start gap-3 lg:grid-cols-2">
        <article className="rounded-2xl bg-[#0F172A] p-4 text-white">
          <p className="text-xs font-semibold tracking-wide text-slate-300 uppercase">Khối lượng đã làm</p>
          <p className="mt-2 text-4xl font-semibold">{planned === null ? "—" : `${planned}%`}</p>
          <p className="mt-2 text-sm leading-6 text-slate-300">{planned === null ? "Chưa có khối lượng dự toán để tính." : hasRates ? "Theo giá trị dự toán, phần đã thực hiện." : "Theo khối lượng dự toán, phần đã thực hiện."}</p>
        </article>
        <SplitMeter title="Hạng mục" done={split.done} open={split.open} />
      </section>
      <DayColumns title="Ngày gần nhất" rows={bars} />
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(24rem,32rem)] lg:items-stretch">
      <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
        <header className="flex items-center justify-between bg-[#0F172A] px-4 py-3 text-white">
          <h2 className="text-sm font-semibold">Các ngày đã báo cáo</h2>
          <span className="text-xs text-slate-300">{days.length} ngày</span>
        </header>
        <div className="lg:max-h-[calc(100dvh-14rem)] lg:overflow-y-auto">
          {days.map((day) => (
            <details key={day.date} className="border-b border-slate-100 last:border-0">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 text-sm">
                <span className="font-semibold text-slate-950">{day.date}</span>
                <span className={day.issues.length ? "rounded-full bg-[#FFF7ED] px-2 py-0.5 text-xs font-semibold text-[#9A3412]" : "text-xs text-slate-500"}>
                  {day.lines.length} việc{day.issues.length ? " · vấn đề" : ""}
                </span>
              </summary>
              <div className="space-y-1 px-4 pb-3 text-sm text-slate-800">
                {day.lines.map((line, index) => <p key={index}><b>{line.task}.</b> {line.note}</p>)}
                {day.issues.map((issue) => <p key={issue} className="text-[#9A3412]">{issue}</p>)}
              </div>
            </details>
          ))}
          {days.length === 0 ? <p className="px-4 py-6 text-sm text-slate-500">Chưa có ngày nào.</p> : null}
        </div>
      </section>

      <aside className="flex min-h-0 flex-col gap-3 lg:max-h-[calc(100dvh-14rem)]">
        {error ? <ErrorBanner message={error} /> : null}
        {done ? <p className="rounded-2xl bg-[#FFF7ED] px-3 py-2 text-sm text-[#9A3412]">{done}</p> : null}
        <section className="grid shrink-0 grid-cols-3 gap-2">
          <p className="rounded-2xl bg-white px-2 py-2 text-center ring-1 ring-slate-200"><b className="block text-lg text-slate-950">{days.length}</b><span className="text-[11px] text-slate-500">ngày</span></p>
          <p className="rounded-2xl bg-[#FFF7ED] px-2 py-2 text-center ring-1 ring-[#FDBA74]"><b className="block text-lg text-[#9A3412]">{active.length}</b><span className="text-[11px] text-[#9A3412]">đang làm</span></p>
          <p className="rounded-2xl bg-white px-2 py-2 text-center ring-1 ring-slate-200"><b className="block text-lg text-slate-950">{openIssues.length}</b><span className="text-[11px] text-slate-500">vấn đề</span></p>
        </section>
        <section className="flex min-h-40 flex-1 flex-col overflow-hidden rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Đang làm</h2>
          <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
            <div className="flex flex-wrap gap-2">
              {shownActive.map((task) => <span key={task.name} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-800">{task.subject}</span>)}
              {active.length === 0 ? <p className="text-sm text-slate-500">Không còn hạng mục đang mở.</p> : null}
            </div>
            {active.length > shownActive.length ? <p className="mt-2 text-sm text-slate-500">Còn {active.length - shownActive.length} hạng mục đang mở.</p> : null}
          </div>
        </section>
        <section className="flex min-h-40 flex-1 flex-col overflow-hidden rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Tồn đọng</h2>
          <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
            {shownIssues.map((item) => <p key={`${item.date}-${item.text}`} className="mt-2 text-sm text-slate-800"><span className="font-semibold text-[#9A3412]">{item.date}</span> {item.text}</p>)}
            {openIssues.length === 0 ? <p className="mt-2 text-sm text-slate-500">Chưa ghi vấn đề.</p> : null}
            {openIssues.length > shownIssues.length ? <p className="mt-2 text-sm text-slate-500">Còn {openIssues.length - shownIssues.length} vấn đề.</p> : null}
            {note ? <p className="mt-2 text-sm text-slate-600">{note}</p> : null}
          </div>
        </section>
        {manager ? (
          <section className="shrink-0 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Xuất báo cáo</h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="text-sm text-slate-500">Từ
                <input className="field" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
              </label>
              <label className="text-sm text-slate-500">Đến
                <input className="field" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
              </label>
            </div>
            <button type="button" className="btn btn-primary mt-3 w-full text-sm" disabled={busy || !from || !to} onClick={() => void download()}>Tải file</button>
          </section>
        ) : null}
        {manager ? (
          <details className="rounded-2xl border border-dashed border-slate-300 px-3 py-1">
            <summary className="min-h-11 cursor-pointer text-sm text-slate-500">Đóng công trình</summary>
            <p className="pb-2 text-sm text-slate-600">Chỉ dùng khi công trình đã thi công xong.</p>
            <button type="button" className="btn btn-secondary mb-2 text-sm" disabled={busy} onClick={() => void finish()}>Kết thúc dự án</button>
          </details>
        ) : null}
      </aside>
    </div>
    </div>
  );
}
