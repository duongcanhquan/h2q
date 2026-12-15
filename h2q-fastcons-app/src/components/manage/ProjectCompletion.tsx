"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson } from "@/lib/api/cache";

type Shot = { id: string; title: string; file_url: string; taken_on: string };

export function ProjectCompletion({ code }: { code: string }) {
  const [rows, setRows] = useState<Shot[]>([]);
  const [canAdd, setCanAdd] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch(`/api/documents?project=${encodeURIComponent(code)}&kind=cong_trinh`, { credentials: "include" });
    const body = (await response.json().catch(() => ({}))) as { message?: string; rows?: Shot[] };
    if (!response.ok) throw new Error(body.message || "Không mở được ảnh hoàn thành.");
    setRows(body.rows || []);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void getJson("/api/auth/session").then((entry) => {
        const body = (entry.body || {}) as { app_role?: string; duties?: string[] };
        setAdmin(body.app_role === "admin");
        setCanAdd(body.app_role === "admin" || (body.duties || []).includes("quan_ly"));
      });
      load().catch((err: unknown) => setError(err instanceof Error ? err.message : "Không mở được ảnh hoàn thành.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [code]);

  async function onFile(file: File) {
    setError("");
    const body = new FormData();
    body.set("file", file);
    body.set("kind", "cong_trinh");
    body.set("title", file.name || "Ảnh hoàn thành");
    body.set("project_code", code);
    body.set("note", "Ảnh báo cáo hoàn thành");
    const response = await fetch("/api/documents", { method: "POST", body, credentials: "include" });
    const data = (await response.json().catch(() => ({}))) as { message?: string };
    if (!response.ok) {
      setError(data.message || "Không lưu được ảnh.");
      return;
    }
    await load();
  }

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở báo cáo hoàn thành…</p>;

  return (
    <div className="space-y-3">
      {error ? <ErrorBanner message={error} /> : null}
      {canAdd ? <label className="btn btn-primary cursor-pointer text-sm">
        Thêm ảnh hoàn thành
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void onFile(file);
          }}
        />
      </label> : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {rows.map((row) => (
          <div key={row.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
            <a href={row.file_url} target="_blank" rel="noreferrer" className="block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={row.file_url} alt={row.title} loading="lazy" decoding="async" className="aspect-square w-full object-cover" />
            </a>
            <span className="flex items-center justify-between px-2">
              <span className="truncate text-xs text-slate-500">{String(row.taken_on || "").slice(0, 10)}</span>
              {admin ? <button type="button" className="inline-flex min-h-11 items-center text-sm font-semibold text-red-700" onClick={() => void fetch(`/api/documents?id=${encodeURIComponent(row.id)}`, { method: "DELETE", credentials: "include" }).then(() => load())}>Xóa</button> : null}
            </span>
          </div>
        ))}
      </div>
      {rows.length === 0 ? <p className="text-sm text-slate-500">Chưa có ảnh hoàn thành. Thêm ảnh khi công trình đã thi công xong.</p> : null}
    </div>
  );
}
