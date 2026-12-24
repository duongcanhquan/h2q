"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { foldSearch } from "@/lib/construction/supplier-catalog";

export function ChoiceButtons({
  label,
  value,
  onChange,
  options,
  empty,
  name,
  required = false,
  changeLabel = "Đổi",
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  options: { id: string; label: string; hint?: string }[];
  empty?: string;
  name?: string;
  required?: boolean;
  changeLabel?: string;
}) {
  const [open, setOpen] = useState(!value);
  const [query, setQuery] = useState("");
  const previous = useRef(value);
  const picked = options.find((row) => row.id === value);
  const shown = useMemo(() => {
    const needle = foldSearch(query);
    if (!needle) return options;
    return options.filter((row) => foldSearch(`${row.label} ${row.hint || ""}`).includes(needle));
  }, [options, query]);
  const choosing = open || !picked;

  useEffect(() => {
    if (!previous.current && value) setOpen(false);
    previous.current = value;
  }, [value]);

  return (
    <div className="space-y-2">
      {name ? <input type="hidden" name={name} value={value} required={required} /> : null}
      <p className="field-label">{label}</p>
      {picked && !choosing ? (
        <button type="button" className="flex min-h-12 w-full items-center justify-between rounded-2xl bg-white px-4 text-left ring-1 ring-slate-200" onClick={() => setOpen(true)}>
          <span className="min-w-0">
            <span className="block font-semibold text-slate-950">{picked.label}</span>
            {picked.hint ? <span className="block text-sm text-slate-600">{picked.hint}</span> : null}
          </span>
          <span className="shrink-0 text-sm font-semibold text-[#9A3412]">{changeLabel}</span>
        </button>
      ) : (
        <>
          {options.length > 5 ? (
            <input className="field min-h-12 text-base" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Tìm ${label.toLowerCase()}`} aria-label={`Tìm ${label}`} />
          ) : null}
          {empty ? (
            <button
              type="button"
              className={`btn min-h-12 w-full ${!value ? "btn-primary" : "btn-secondary"}`}
              onClick={() => {
                onChange("");
                setOpen(false);
                setQuery("");
              }}
            >
              {empty}
            </button>
          ) : null}
          <div className="grid gap-2">
            {shown.map((row) => (
              <button
                key={row.id}
                type="button"
                aria-pressed={value === row.id}
                className={`min-h-12 rounded-xl px-3 py-2 text-left ring-1 ${value === row.id ? "bg-[#EA580C] font-semibold text-[#111111] ring-[#EA580C]" : "bg-white text-slate-900 ring-slate-200"}`}
                onClick={() => {
                  onChange(row.id);
                  setOpen(false);
                  setQuery("");
                }}
              >
                <span className="block">{row.label}</span>
                {row.hint ? <span className="mt-0.5 block text-sm opacity-80">{row.hint}</span> : null}
              </button>
            ))}
          </div>
          {shown.length === 0 ? <p className="text-sm text-slate-500">Không thấy mục này.</p> : null}
        </>
      )}
    </div>
  );
}
