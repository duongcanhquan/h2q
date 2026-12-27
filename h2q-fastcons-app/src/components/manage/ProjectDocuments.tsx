"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { MediaStrip } from "@/components/media/MediaStrip";
import { getJson } from "@/lib/api/cache";
import { DOCUMENT_ACCEPT, isImageName, isPdfName, isSheetName, isVideoName } from "@/lib/media/kinds";
import { fileOpenHref } from "@/lib/storage/href";
import { prepareDocumentFile } from "@/lib/media/compress";

type Doc = { id: string; title: string; file_url: string; taken_on: string; kind: string };

const FILES = new Set(["tep", "hoa_don"]);

function face(url: string) {
  if (isPdfName(url)) return "pdf";
  if (isVideoName(url)) return "video";
  if (isImageName(url)) return "image";
  if (isSheetName(url)) return "sheet";
  return "file";
}

export function ProjectDocuments({ code, stacked = false }: { code: string; stacked?: boolean }) {
  const [rows, setRows] = useState<Doc[]>([]);
  const [open, setOpen] = useState("");
  const [canAdd, setCanAdd] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch(`/api/documents?project=${encodeURIComponent(code)}`, { credentials: "include" });
    const body = (await response.json().catch(() => ({}))) as { message?: string; rows?: Doc[] };
    if (!response.ok) throw new Error(body.message || "Không mở được tài liệu.");
    const files = (body.rows || []).filter((row) => FILES.has(row.kind));
    setRows(files);
    setOpen((current) => current || files[0]?.id || "");
  }

  useEffect(() => {
    void getJson("/api/auth/session").then((entry) => {
      const body = (entry.body || {}) as { app_role?: string; duties?: string[] };
      setAdmin(body.app_role === "superadmin");
      setCanAdd(body.app_role === "superadmin" || (body.duties || []).includes("quan_ly"));
    });
    load().catch((err: unknown) => setError(err instanceof Error ? err.message : "Không mở được tài liệu.")).finally(() => setLoading(false));
  }, [code]);

  async function onFile(file: File) {
    setError("");
    setBusy("Đang nén…");
    try {
      const slim = await prepareDocumentFile(file);
      setBusy("Đang lưu…");
      const body = new FormData();
      body.set("file", slim);
      body.set("kind", "tep");
      body.set("title", slim.name || "Tài liệu");
      body.set("project_code", code);
      const response = await fetch("/api/documents", { method: "POST", body, credentials: "include" });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) {
        setError(data.message || "Không lưu được tài liệu.");
        return;
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được tài liệu.");
    } finally {
      setBusy("");
    }
  }

  const reading = rows.find((row) => row.id === open) || null;

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở tài liệu…</p>;

  return (
    <div className="space-y-3">
      {error ? <ErrorBanner message={error} /> : null}
      {canAdd ? <label className={`btn btn-primary cursor-pointer text-sm ${busy ? "pointer-events-none opacity-70" : ""}`}>
        {busy || "Thêm tài liệu"}
        <input
          type="file"
          accept={DOCUMENT_ACCEPT}
          className="hidden"
          disabled={Boolean(busy)}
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
                <a href={fileOpenHref(row.file_url) || undefined} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[#9A3412]">Đọc</a>
                {admin ? <button type="button" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-red-700" onClick={() => void fetch(`/api/documents?id=${encodeURIComponent(row.id)}`, { method: "DELETE", credentials: "include" }).then(() => load())}>Xóa</button> : null}
              </span>
            </div>
          ))}
          {rows.length === 0 ? <p className="text-sm text-slate-500">Chưa có tệp. Thêm ảnh, video, PDF hoặc Excel của công trình này.</p> : null}
        </div>
        {reading && face(reading.file_url) === "pdf" ? (
          <iframe title={reading.title} src={fileOpenHref(reading.file_url) || reading.file_url} className={`${stacked ? "h-80" : "h-[70vh]"} w-full rounded-2xl bg-white ring-1 ring-slate-200`} />
        ) : reading && (face(reading.file_url) === "image" || face(reading.file_url) === "video") ? (
          <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <MediaStrip urls={[reading.file_url]} title={reading.title} />
          </div>
        ) : reading ? (
          <p className="rounded-2xl bg-white px-4 py-6 text-sm text-slate-600 ring-1 ring-slate-200">Bấm Đọc để mở {reading.title}. Excel và tệp khác mở bằng ứng dụng trên máy.</p>
        ) : null}
      </div>
    </div>
  );
}
