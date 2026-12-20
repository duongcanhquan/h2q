"use client";

import { useState } from "react";
import { ZoomIn, X } from "lucide-react";
import { artForTab } from "@/lib/rules/art";
import type { RuleTabId } from "@/lib/rules/meiko";

export function RuleArt({ tab }: { tab: RuleTabId }) {
  const rows = artForTab(tab);
  const [open, setOpen] = useState<string | null>(null);
  const current = rows.find((row) => row.src === open) || null;
  if (!rows.length) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {rows.map((row) => (
        <figure key={row.src} className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
          <button
            type="button"
            className="relative block w-full bg-slate-50 text-left"
            onClick={() => setOpen(row.src)}
            aria-label={`Phóng to ${row.caption}`}
          >
            <img src={row.src} alt={row.alt} className="mx-auto max-h-[28rem] w-full object-contain object-top sm:max-h-[32rem]" />
            <span className="absolute right-2 bottom-2 inline-flex min-h-11 items-center gap-1 rounded-xl bg-white/95 px-3 text-sm font-semibold text-slate-800 ring-1 ring-slate-200">
              <ZoomIn className="size-4" />
              Phóng to
            </span>
          </button>
          <figcaption className="px-3 py-2 text-sm font-medium text-slate-700">{row.caption}</figcaption>
        </figure>
      ))}
      {current ? (
        <div className="fixed inset-0 z-[60] flex items-end bg-slate-950/70 p-3 sm:items-center sm:justify-center" onClick={() => setOpen(null)}>
          <div className="max-h-[92vh] w-full max-w-4xl overflow-auto rounded-2xl bg-white p-3" onClick={(event) => event.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-950">{current.caption}</p>
              <button type="button" className="btn btn-ghost min-h-11 px-3" onClick={() => setOpen(null)} aria-label="Đóng hình">
                <X className="size-5" />
              </button>
            </div>
            <img src={current.src} alt={current.alt} className="h-auto w-full" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
