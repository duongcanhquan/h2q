const INK = "#0F172A";

function dayLabel(date: string) {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

function barHeight(value: number, max: number) {
  if (value <= 0) return "0%";
  return `${Math.max(8, Math.round((value / max) * 100))}%`;
}

export function SplitMeter({
  title,
  done,
  open,
  doneLabel = "Xong",
  openLabel = "Đang làm",
}: {
  title: string;
  done: number;
  open: number;
  doneLabel?: string;
  openLabel?: string;
}) {
  const total = done + open;
  const donePct = total ? Math.round((done / total) * 100) : 0;
  return (
    <article className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{title}</h2>
      <p className="mt-2 text-3xl font-semibold tracking-tight" style={{ color: INK }}>{total ? `${donePct}%` : "—"}</p>
      <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${doneLabel} ${done}, ${openLabel} ${open}`}>
        <span className="h-full bg-[#0F766E]" style={{ width: `${donePct}%` }} />
        <span className="h-full bg-[#EA580C]" style={{ width: `${total ? 100 - donePct : 0}%` }} />
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
        <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-[#0F766E]" />{doneLabel} {done}</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-[#EA580C]" />{openLabel} {open}</span>
      </p>
    </article>
  );
}

export function DayColumns({
  title,
  rows,
}: {
  title: string;
  rows: { date: string; work: number; issues: number; labour: number }[];
}) {
  const max = Math.max(1, ...rows.map((row) => Math.max(row.work, row.issues, row.labour)));
  const showLabour = rows.some((row) => row.labour > 0);
  return (
    <article className="min-w-0 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{title}</h2>
      {rows.length === 0 ? <p className="mt-3 text-sm text-slate-500">Chưa có ngày báo cáo.</p> : (
        <>
          <ul className="mt-3 space-y-3 lg:hidden">
            {rows.map((row) => (
              <li key={row.date}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-semibold text-slate-950">{dayLabel(row.date)}</span>
                  <span className="text-right text-slate-600">
                    {row.work} việc
                    {row.issues ? ` · ${row.issues} vấn đề` : ""}
                    {showLabour && row.labour ? ` · ${row.labour} người` : ""}
                  </span>
                </div>
                <div className="mt-1 grid gap-1">
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-[#EA580C]" style={{ width: `${Math.round((row.work / max) * 100)}%` }} />
                  </div>
                  {row.issues ? (
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-[#D97706]" style={{ width: `${Math.round((row.issues / max) * 100)}%` }} />
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-3 hidden h-48 items-end gap-2 overflow-x-auto border-b border-slate-200 pb-1 lg:flex">
            {rows.map((row) => (
              <div key={row.date} className="flex min-w-12 flex-1 flex-col items-center justify-end gap-0.5">
                <span className="text-[11px] font-semibold tabular-nums text-slate-700" title={`${row.work} việc`}>{row.work}</span>
                <span className="h-4 text-[11px] font-semibold tabular-nums text-[#B45309]" title={row.issues ? `${row.issues} vấn đề` : undefined}>{row.issues ? row.issues : ""}</span>
                {showLabour ? <span className="h-4 text-[11px] font-semibold tabular-nums text-[#0F766E]" title={row.labour ? `${row.labour} người` : undefined}>{row.labour ? row.labour : ""}</span> : null}
                <div className="flex h-24 w-full items-end justify-center gap-0.5">
                  <span className="w-2.5 rounded-t bg-[#EA580C]" style={{ height: barHeight(row.work, max) }} title={`${dayLabel(row.date)}: ${row.work} việc`} />
                  <span className="w-2.5 rounded-t bg-[#D97706]" style={{ height: barHeight(row.issues, max) }} title={`${dayLabel(row.date)}: ${row.issues} vấn đề`} />
                  {showLabour ? <span className="w-2.5 rounded-t bg-[#0F766E]" style={{ height: barHeight(row.labour, max) }} title={`${dayLabel(row.date)}: ${row.labour} người`} /> : null}
                </div>
                <span className="text-[11px] font-semibold text-slate-500">{dayLabel(row.date)}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-[#EA580C]" />Việc</span>
            <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-[#D97706]" />Vấn đề</span>
            {showLabour ? <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-[#0F766E]" />Người</span> : null}
          </p>
        </>
      )}
    </article>
  );
}

export function RankBars({
  title,
  empty,
  rows,
}: {
  title: string;
  empty: string;
  rows: { id: string; label: string; value: number; tone?: "doing" | "done" }[];
}) {
  return (
    <article className="min-w-0 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{title}</h2>
      {rows.length === 0 ? <p className="mt-3 text-sm text-slate-500">{empty}</p> : (
        <ul className="mt-3 space-y-3">
          {rows.map((row) => {
            const color = row.tone === "done" ? "#0F766E" : "#EA580C";
            const width = Math.max(0, Math.min(100, Math.round(row.value)));
            return (
              <li key={row.id}>
                <div className="flex items-start justify-between gap-3 text-sm">
                  <span className="min-w-0 break-words text-slate-700">{row.label}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-slate-950">{width}%</span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full" style={{ width: `${width}%`, background: color }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}
