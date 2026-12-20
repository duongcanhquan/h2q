"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { asQuoteLines, lineMoney, type QuoteLine } from "@/lib/construction/client-quote";
import { ErrorBanner } from "@/components/ui/ErrorBanner";

type Listed = { id: string; code: string; title: string };

const money = (value: number) => new Intl.NumberFormat("vi-VN").format(Math.round(value || 0));

export function QuoteView({ code }: { code: string }) {
  const [list, setList] = useState<Listed[]>([]);
  const [id, setId] = useState("");
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetch(`/api/client-quotes?project=${encodeURIComponent(code)}`, { credentials: "include" })
        .then(async (response) => {
          const body = (await response.json().catch(() => ({}))) as { message?: string; rows?: Listed[] };
          if (!response.ok) throw new Error(body.message || "Không xem được báo giá.");
          const rows = body.rows || [];
          setList(rows);
          setId(rows[0]?.id || "");
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : "Không xem được báo giá."))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [code]);

  useEffect(() => {
    if (!id) return;
    const timer = window.setTimeout(() => {
      void fetch(`/api/client-quotes/${id}`, { credentials: "include" })
        .then(async (response) => {
          const body = (await response.json().catch(() => ({}))) as { message?: string; lines?: unknown };
          if (!response.ok) throw new Error(body.message || "Không mở được báo giá.");
          setLines(asQuoteLines(body.lines));
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : "Không mở được báo giá."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [id]);

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở báo giá…</p>;

  const total = lines.filter((line) => line.kind === "item").reduce((sum, line) => sum + lineMoney(line).total, 0);

  return (
    <div className="space-y-3">
      {error ? <ErrorBanner message={error} /> : null}
      <p className="text-sm font-semibold text-slate-950">Tổng {money(total)} đ</p>
      {list.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {list.map((item) => (
            <button key={item.id} type="button" className={`min-h-11 rounded-2xl px-3 text-sm font-semibold ${id === item.id ? "bg-[#EA580C] text-[#111111]" : "bg-white ring-1 ring-slate-200"}`} onClick={() => setId(item.id)}>
              {item.code}
            </button>
          ))}
        </div>
      ) : null}
      <div className="phone-table overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">Hạng mục</th>
              <th className="px-3 py-2">ĐVT</th>
              <th className="px-3 py-2 text-right">KL</th>
              <th className="px-3 py-2 text-right">Tiền</th>
            </tr>
          </thead>
          <tbody className="list-rows">
            {lines.map((line) => line.kind === "item" ? (
              <tr key={line.id} className="border-b border-slate-100 last:border-0">
                <td className="px-3 py-2" data-label="Hạng mục">{line.description}</td>
                <td className="px-3 py-2" data-label="ĐVT">{line.unit || "—"}</td>
                <td className="px-3 py-2 text-right" data-label="KL">{line.qty}</td>
                <td className="px-3 py-2 text-right" data-label="Tiền">{money(lineMoney(line).total)}</td>
              </tr>
            ) : (
              <tr key={line.id} className="tone-keep bg-slate-200">
                <td colSpan={4} className="px-3 py-2 font-semibold text-slate-900" data-label="">{line.description}</td>
              </tr>
            ))}
            {lines.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-slate-500" data-label="">Công trình này chưa có hạng mục báo giá.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
