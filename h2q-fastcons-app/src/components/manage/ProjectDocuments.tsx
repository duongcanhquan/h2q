"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson } from "@/lib/api/cache";

type Doc = { id: string; title: string; file_url: string; taken_on: string; kind: string };

const FILES = new Set(["tep", "hoa_don"]);

function isPdf(row: Doc) {
  return /\.pdf($|\?)/i.test(row.file_url) || /\.pdf$/i.test(row.title);
}

export function ProjectDocuments({ code, stacked = false }: { code: string; stacked?: boolean }) {
  const [rows, setRows] = useState<Doc[]>([]);
  const [open, setOpen] = useState("");
  const [canAdd, setCanAdd] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch(`/api/documents?project=${encodeURIComponent(code)}`, { credentials: "include" });
    const body = (await response.json().catch(() => ({}))) as { message?: string; rows?: Doc[] };
    if (!response.ok) throw new Error(body.message || "Không mở được tài liệu.");
    const files = (body.rows || []).filter((row) => FILES.has(row.kind));
    setRows(files);
    setOpen((current) => current || files.find(isPdf)?.id || "");
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void getJson("/api/auth/session").then((entry) => {
        const body = (entry.body || {}) as { app_role?: string; duties?: string[] };
        setAdmin(body.app_role === "admin");
        setCanAdd(body.app_role === "admin" || (body.duties || []).includes("quan_ly"));
      });
      load().catch((err: unknown) => setError(err instanceof Error ? err.message : "Không mở được tài liệu.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [code]);

  async function onFile(file: File) {
    setError("");
    const body = new FormData();
    body.set("file", file);
    body.set("kind", "tep");
    body.set("title", file.name || "Tài liệu");
    body.set("project_code", code);
    const response = await fetch("/api/documents", { method: "POST", body, credentials: "include" });
    const data = (await response.json().catch(() => ({}))) as { message?: string };
    if (!response.ok) {
      setError(data.message || "Không lưu được tài liệu.");
      return;
    }
    await load();
  }

  const reading = rows.find((row) => row.id === open) || null;

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở tài liệu…</p>;

  return (
    <div className="space-y-3">
      {error ? <ErrorBanner message={error} /> : null}
      {canAdd ? <label className="btn btn-primary cursor-pointer text-sm">
        Thêm tài liệu
        <input
          type="file"
          accept="application/pdf,.pdf,.doc,.docx,.xls,.xlsx"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void onFile(file);
          }}
        />
      </label> : null}
      <div className={stacked ? "space-y-3" : "grid items-start gap-3 lg:grid-cols-[18rem_minmax(0,1fr)]"}>
        <div className="space-y-2">
          {rows.map((row) => (
            <div key={row.id} className={`flex min-h-11 items-center justify-between gap-2 rounded-2xl px-3 ring-1 ${open === row.id ? "bg-[#FFF7ED] ring-[#EA580C]" : "bg-white ring-slate-200"}`}>
              <button type="button" onClick={() => setOpen(row.id)} className="min-w-0 flex-1 py-2 text-left">
                <span className="block truncate text-sm font-semibold text-slate-950">{row.title}</span>
                <span className="text-xs text-slate-500">{String(row.taken_on || "").slice(0, 10)} · {row.kind === "hoa_don" ? "Hóa đơn" : "Tệp"}</span>
              </button>
              <span className="flex shrink-0 items-center">
                <a href={row.file_url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[#9A3412]">Đọc</a>
                {admin ? <button type="button" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-red-700" onClick={() => void fetch(`/api/documents?id=${encodeURIComponent(row.id)}`, { method: "DELETE", credentials: "include" }).then(() => load())}>Xóa</button> : null}
              </span>
            </div>
          ))}
          {rows.length === 0 ? <p className="text-sm text-slate-500">Chưa có tệp. Thêm PDF hoặc file văn bản của công trình này.</p> : null}
        </div>
        {reading && isPdf(reading) ? (
          <iframe title={reading.title} src={reading.file_url} className={`${stacked ? "h-80" : "h-[70vh]"} w-full rounded-2xl bg-white ring-1 ring-slate-200`} />
        ) : reading ? (
          <p className="rounded-2xl bg-white px-4 py-6 text-sm text-slate-600 ring-1 ring-slate-200">Bấm Đọc để mở {reading.title}.</p>
        ) : null}
      </div>
    </div>
  );
}
