"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";

type Doc = { id: string; title: string; file_url: string; taken_on: string; kind: string };

const KIND: Record<string, string> = {
  tep: "Tệp",
  hien_trang: "Hiện trạng",
  tien_do: "Tiến độ",
  cong_trinh: "Công trình",
  vat_lieu: "Vật liệu",
  cong_nhan: "Nhân công",
  hoa_don: "Hóa đơn",
};

export function ProjectDocuments({ code }: { code: string }) {
  const [rows, setRows] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetch(`/api/documents?project=${encodeURIComponent(code)}`, { credentials: "include" })
        .then(async (response) => {
          const body = (await response.json().catch(() => ({}))) as { message?: string; rows?: Doc[] };
          if (!response.ok) throw new Error(body.message || "Không mở được tài liệu.");
          setRows(body.rows || []);
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : "Không mở được tài liệu."))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [code]);

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở tài liệu…</p>;

  return (
    <div className="space-y-2">
      {error ? <ErrorBanner message={error} /> : null}
      {rows.map((row) => (
        <a key={row.id} href={row.file_url} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-white px-3 ring-1 ring-slate-200">
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-slate-950">{row.title}</span>
            <span className="text-xs text-slate-500">{String(row.taken_on || "").slice(0, 10)} · {KIND[row.kind] || "Tài liệu"}</span>
          </span>
          <span className="shrink-0 text-sm font-semibold text-[#9A3412]">Đọc</span>
        </a>
      ))}
      {rows.length === 0 ? <p className="text-sm text-slate-500">Công trình này chưa có tài liệu.</p> : null}
    </div>
  );
}
