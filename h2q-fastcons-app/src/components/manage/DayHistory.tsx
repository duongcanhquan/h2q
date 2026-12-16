"use client";

import { useEffect, useState } from "react";
import { getJson } from "@/lib/api/cache";

type Line = { task: string; note: string; quantity: number | null };
type Day = { date: string; weather: string; lines: Line[]; issues: string[] };

export function DayHistory({ code }: { code: string }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<Day[]>([]);
  const [picked, setPicked] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      void getJson(`/api/diaries?project=${encodeURIComponent(code)}&all=1`)
        .then((entry) => {
          const body = (entry.body || {}) as { message?: string; days?: Day[] };
          if (!entry.ok) throw new Error(body.message || "Không tải được các ngày trước.");
          const list = body.days || [];
          setDays(list);
          setPicked(list[0]?.date || "");
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : "Không tải được các ngày trước."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, code]);

  const day = days.find((item) => item.date === picked);

  return (
    <>
      <button type="button" className="btn btn-secondary text-sm" data-quiet onClick={() => setOpen(true)}>Các ngày trước</button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Các ngày trước" onClick={() => setOpen(false)}>
          <div className="flex max-h-[80dvh] w-full max-w-3xl flex-col rounded-2xl bg-white" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}>
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <h2 className="font-semibold text-slate-950">Các ngày trước</h2>
              <button type="button" className="min-h-11 px-3 text-sm font-semibold text-[#9A3412]" onClick={() => setOpen(false)}>Đóng</button>
            </div>
            {error ? <p className="px-4 text-sm text-red-700">{error}</p> : null}
            <div className="grid min-h-0 flex-1 gap-3 overflow-hidden px-4 pb-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
              <div className="flex gap-2 overflow-x-auto sm:block sm:overflow-y-auto">
                {days.map((item) => (
                  <button key={item.date} type="button" className={`mb-1 min-h-11 w-full rounded-xl px-3 text-left text-sm font-semibold ${picked === item.date ? "bg-[#EA580C] text-[#111111]" : "bg-slate-50 text-slate-800"}`} onClick={() => setPicked(item.date)}>
                    {item.date}{item.issues.length ? " · vấn đề" : ""}
                  </button>
                ))}
                {days.length === 0 ? <p className="text-sm text-slate-500">Chưa có ngày nào.</p> : null}
              </div>
              <div className="overflow-y-auto text-sm text-slate-800">
                {day ? (
                  <>
                    <p className="font-semibold">{day.date}{day.weather ? ` · ${day.weather}` : ""}</p>
                    {day.lines.map((line, index) => <p key={index} className="mt-2"><span className="font-semibold">{line.task}.</span> {line.note}{line.quantity ? ` · ${line.quantity}` : ""}</p>)}
                    {day.issues.length ? <p className="mt-2 text-[#9A3412]">Vấn đề: {day.issues.join(" · ")}</p> : null}
                    {day.lines.length === 0 ? <p className="mt-2 text-slate-500">Ngày này chưa ghi việc.</p> : null}
                  </>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
