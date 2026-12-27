"use client";

import { useEffect, useRef, useState } from "react";
import { confirmTone, swapPending } from "@/lib/construction/confirm";

type Pending = { message: string; resolve: (ok: boolean) => void };

let openAsk: ((message: string) => Promise<boolean>) | null = null;

export function askConfirm(message: string): Promise<boolean> {
  if (!openAsk) return Promise.resolve(false);
  return openAsk(message);
}

export function ConfirmHost() {
  const [pending, setPending] = useState<Pending | null>(null);
  const pendingRef = useRef<Pending | null>(null);

  useEffect(() => {
    openAsk = (message) =>
      new Promise((resolve) => {
        const next = { message, resolve };
        pendingRef.current = swapPending(pendingRef.current, next);
        setPending(next);
      });
    return () => {
      openAsk = null;
      pendingRef.current = swapPending(pendingRef.current, null);
    };
  }, []);

  useEffect(() => {
    if (!pending) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") finish(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending]);

  if (!pending) return null;

  const current = pending;
  const danger = confirmTone(current.message) === "danger";

  function finish(ok: boolean) {
    const open = pendingRef.current;
    pendingRef.current = null;
    open?.resolve(ok);
    setPending(null);
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      onClick={() => finish(false)}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={`px-5 py-4 ${danger ? "bg-rose-700" : "bg-[#9A3412]"}`}>
          <h2 id="confirm-title" className="text-base font-bold uppercase tracking-wide text-white">
            {danger ? "Cần xác nhận" : "Xác nhận"}
          </h2>
        </div>
        <p id="confirm-message" className="px-5 py-5 text-base leading-6 text-slate-800">
          {current.message}
        </p>
        <div className="grid grid-cols-2 gap-3 px-5 pb-5">
          <button
            type="button"
            autoFocus
            className="min-h-12 rounded-xl bg-slate-100 text-sm font-semibold text-slate-800 ring-1 ring-slate-300"
            onClick={() => finish(false)}
          >
            Hủy
          </button>
          <button
            type="button"
            className={`min-h-12 rounded-xl text-sm font-semibold ${danger ? "bg-rose-700 text-white" : "bg-[#EA580C] text-[#111111]"}`}
            onClick={() => finish(true)}
          >
            Đồng ý
          </button>
        </div>
      </div>
    </div>
  );
}
