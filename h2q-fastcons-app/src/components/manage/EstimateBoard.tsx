"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { ESTIMATE_TEMPLATES, isSectionCode } from "@/lib/construction/estimate-templates";
import { parseQuantity } from "@/lib/construction/rules";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { useCarryProject } from "@/lib/construction/use-carry-project";

type Project = { id: string; code: string; name: string };
type Header = { id: string; code: string; title: string; status: string; project_code: string; project_name: string; line_count: number; planned_amount: number };
type Line = { id: string; code: string; description: string; unit: string | null; planned_qty: number; rate: number };
type Photo = { id: string; title: string; file_url: string };

const money = (n: number) => new Intl.NumberFormat("vi-VN").format(Math.round(n || 0));

export function EstimateBoard({ initialProject = "" }: { initialProject?: string }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [rows, setRows] = useState<Header[]>([]);
  const [project, setProject] = useState(initialProject);
  const [picked, setPicked] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [title, setTitle] = useState("");
  const [sectionName, setSectionName] = useState("");
  const [draft, setDraft] = useState({ section: "", description: "", unit: "", qty: "", rate: "" });
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sheetLocked, setSheetLocked] = useState(false);
  const [same, setSame] = useState<string[]>([]);
  useCarryProject(project);

  const visible = useMemo(() => rows.filter((row) => !project || row.project_code === project), [rows, project]);
  const current = visible.find((row) => row.id === picked) || null;
  const open = current && (current.status === "Draft" || current.status === "Submitted") && !sheetLocked;

  async function reload(force = false) {
    const [res, session] = await Promise.all([getJson("/api/registers/boq", force), getJson("/api/auth/session", force)]);
    const data = (res.body || {}) as { message?: string; rows?: Header[]; projects?: Project[] };
    if (!res.ok) throw new ApiError(data.message || "Không tải được dự toán.", res.status);
    const who = (session.body || {}) as { app_role?: string };
    setAdmin(who.app_role === "admin");
    setRows(data.rows || []);
    setProjects(data.projects || []);
  }

  async function openLines(id: string) {
    const response = await fetch(`/api/registers/boq/${id}/lines`, { credentials: "include" });
    const body = (await response.json().catch(() => ({}))) as { message?: string; lines?: Line[]; locked?: boolean; same?: string[] };
    if (!response.ok) throw new ApiError(body.message || "Không mở được dự toán.", response.status);
    setLines(body.lines || []);
    setSheetLocked(Boolean(body.locked));
    setSame(body.same || []);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      reload().catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được dự toán.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!project) {
      setPhotos([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void fetch(`/api/documents?project=${encodeURIComponent(project)}&kind=hien_trang`, { credentials: "include" })
        .then((response) => response.json())
        .then((body: { rows?: Photo[] }) => setPhotos(body.rows || []))
        .catch(() => setPhotos([]));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [project]);

  useEffect(() => {
    if (!picked) return;
    const timer = window.setTimeout(() => {
      openLines(picked).catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không mở được dự toán."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [picked]);

  async function mutate(body: Record<string, unknown>) {
    const action = String(body.action || "");
    const ask = action === "delete" ? "Xóa dòng này?"
      : action === "save" ? "Lưu thay đổi dòng này?"
        : action === "line" ? "Thêm dòng này?"
          : action === "section" ? "Thêm mục này?"
            : action === "template" ? "Thêm mẫu này vào dự toán?"
              : "";
    if (ask && !window.confirm(ask)) return;
    setError("");
    const response = await fetch(`/api/registers/boq/${picked}/lines`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as { message?: string };
    if (!response.ok) {
      setError(data.message || "Không sửa được dự toán.");
      return;
    }
    await openLines(picked);
    invalidate("/api/registers/boq");
    await reload(true);
  }

  async function createEstimate() {
    setError("");
    const code = `DT-${String(visible.length + 1).padStart(2, "0")}`;
    const response = await fetch("/api/registers/boq", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ project_code: project, code, title, revision: 0 }),
    });
    const data = (await response.json().catch(() => ({}))) as { message?: string; id?: string };
    if (!response.ok || !data.id) {
      setError(data.message || "Không tạo được dự toán.");
      return;
    }
    setTitle("");
    invalidate("/api/registers/boq");
    await reload(true);
    setPicked(data.id);
  }

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang tải dự toán…</p>;
  if (!admin) return <p className="rounded-2xl bg-white px-4 py-3 text-sm text-slate-700 ring-1 ring-slate-200">Dự toán trong phần theo dõi chỉ admin dùng.</p>;

  const sections = lines.filter((line) => isSectionCode(line.code));
  const total = lines.reduce((sum, line) => sum + Math.round(Number(line.planned_qty) * Number(line.rate)), 0);

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <div className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 md:grid-cols-[16rem_1fr_auto]">
        {initialProject ? null : (
          <select className="field text-sm" value={project} onChange={(event) => { setProject(event.target.value); setPicked(""); }}>
            <option value="">Mọi công trình</option>
            {projects.map((item) => <option key={item.id} value={item.code}>{item.code} · {item.name}</option>)}
          </select>
        )}
        <input className="field text-sm" placeholder="Tên dự toán mới" value={title} onChange={(event) => setTitle(event.target.value)} />
        <button type="button" className="btn btn-primary text-sm" disabled={!project || !title.trim()} onClick={() => void createEstimate()}>Tạo dự toán</button>
      </div>

      <div className="flex gap-2 overflow-x-auto">
        {visible.map((row) => (
          <button key={row.id} type="button" onClick={() => setPicked(row.id)} className={`min-h-11 shrink-0 rounded-2xl px-3 text-sm font-semibold ${picked === row.id ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-800 ring-1 ring-slate-200"}`}>
            {row.code} · {row.title}
          </button>
        ))}
        {visible.length === 0 ? <p className="text-sm text-slate-500">Chưa có dự toán cho bộ lọc này.</p> : null}
      </div>

      {current ? (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_18rem]">
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-600">{current.project_code} · Thành tiền {money(total)} đ</p>
              <a className="btn btn-secondary text-sm" href={`/api/registers/boq/${current.id}/lines?format=xlsx`}>Xuất Excel</a>
            </div>
            {sections.map((section) => {
              const children = lines.filter((line) => line.code.startsWith(`${section.code}.`));
              return (
                <article key={section.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-950">{section.description}</h3>
                    {open ? <button type="button" className="text-sm font-semibold text-red-700" onClick={() => void mutate({ action: "delete", item_id: section.id }).catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không xóa được."))}>Xóa mục</button> : null}
                  </div>
                  <div className="mt-3 overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                      <thead className="text-xs uppercase text-slate-500">
                        <tr>
                          <th className="py-2 pr-2">Nội dung</th>
                          <th className="py-2 pr-2">Đơn vị</th>
                          <th className="py-2 pr-2 text-right">Khối lượng</th>
                          <th className="py-2 pr-2 text-right">Đơn giá</th>
                          <th className="py-2 text-right">Thành tiền</th>
                        </tr>
                      </thead>
                      <tbody>
                        {children.map((line) => (
                          <LineRow key={line.id} line={line} locked={!open} onSave={(next) => mutate({ action: "save", item_id: line.id, ...next })} onDelete={() => mutate({ action: "delete", item_id: line.id })} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {open ? (
                    <form className="mt-3 grid gap-2 md:grid-cols-[1fr_5rem_6rem_7rem_auto]" onSubmit={(event) => {
                      event.preventDefault();
                      if (draft.section !== section.code) return;
                      void mutate({ action: "line", section: section.code, description: draft.description, unit: draft.unit, qty: draft.qty, rate: draft.rate }).then(() => setDraft({ section: "", description: "", unit: "", qty: "", rate: "" })).catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không thêm được dòng."));
                    }}>
                      <input className="field text-sm" placeholder="Thêm dòng trong mục này" value={draft.section === section.code ? draft.description : ""} onChange={(event) => setDraft({ ...draft, section: section.code, description: event.target.value })} />
                      <input className="field text-sm" placeholder="ĐV" value={draft.section === section.code ? draft.unit : ""} onChange={(event) => setDraft({ ...draft, section: section.code, unit: event.target.value })} />
                      <input className="field text-sm" placeholder="KL" inputMode="decimal" value={draft.section === section.code ? draft.qty : ""} onChange={(event) => setDraft({ ...draft, section: section.code, qty: event.target.value })} />
                      <input className="field text-sm" placeholder="Đơn giá" inputMode="decimal" value={draft.section === section.code ? draft.rate : ""} onChange={(event) => setDraft({ ...draft, section: section.code, rate: event.target.value })} />
                      <button className="btn btn-secondary text-sm">Thêm</button>
                    </form>
                  ) : null}
                </article>
              );
            })}
            {open ? (
              <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void mutate({ action: "section", name: sectionName }).then(() => setSectionName("")).catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không thêm được mục.")); }}>
                <input className="field text-sm" placeholder="Tên mục mới, ví dụ Mái" value={sectionName} onChange={(event) => setSectionName(event.target.value)} />
                <button className="btn btn-secondary text-sm">Thêm mục</button>
              </form>
            ) : <p className="text-sm text-slate-500">{sheetLocked ? "Công trình đã chạy. Dự toán chỉ xem, không sửa." : "Bản đã chốt. Không thêm bớt dòng."}</p>}
            {same.length ? <p className="text-sm text-amber-800">Trùng báo giá: {same.join(", ")}</p> : null}
          </section>
          <aside className="space-y-3">
            <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
              <h3 className="font-semibold text-slate-950">Mẫu có sẵn</h3>
              <div className="mt-3 space-y-2">
                {ESTIMATE_TEMPLATES.map((template) => (
                  <button key={template.id} type="button" disabled={!open} className="block min-h-11 w-full rounded-xl bg-slate-50 px-3 text-left text-sm disabled:opacity-50" onClick={() => void mutate({ action: "template", template: template.id }).catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không thêm được mẫu."))}>
                    <span className="font-semibold text-slate-950">{template.name}</span>
                    <span className="mt-0.5 block text-slate-600">{template.detail}</span>
                  </button>
                ))}
              </div>
            </section>
            <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
              <h3 className="font-semibold text-slate-950">Ảnh thực địa</h3>
              {photos.length ? (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {photos.map((photo) => (
                    <a key={photo.id} href={photo.file_url} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.file_url} alt={photo.title} loading="lazy" decoding="async" className="h-16 w-full rounded-lg object-cover" />
                    </a>
                  ))}
                </div>
              ) : <p className="mt-2 text-sm text-slate-500">Chưa có ảnh hiện trạng của công trình này.</p>}
            </section>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function LineRow({
  line,
  locked,
  onSave,
  onDelete,
}: {
  line: Line;
  locked: boolean;
  onSave: (next: { description: string; unit: string; qty: string; rate: string }) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [description, setDescription] = useState(line.description);
  const [unit, setUnit] = useState(line.unit || "");
  const [qty, setQty] = useState(String(line.planned_qty || ""));
  const [rate, setRate] = useState(String(line.rate || ""));
  const amount = Math.round((parseQuantity(qty) || 0) * (parseQuantity(rate) || 0));
  return (
    <tr className="border-t border-slate-100">
      <td className="py-2 pr-2"><input className="field text-sm" disabled={locked} value={description} onChange={(event) => setDescription(event.target.value)} /></td>
      <td className="py-2 pr-2"><input className="field text-sm" disabled={locked} value={unit} onChange={(event) => setUnit(event.target.value)} /></td>
      <td className="py-2 pr-2"><input className="field text-sm text-right" disabled={locked} value={qty} onChange={(event) => setQty(event.target.value)} /></td>
      <td className="py-2 pr-2"><input className="field text-sm text-right" disabled={locked} value={rate} onChange={(event) => setRate(event.target.value)} /></td>
      <td className="py-2 text-right whitespace-nowrap">
        {money(amount)}
        {locked ? null : (
          <span className="ml-2 space-x-2">
            <button type="button" className="font-semibold text-[#9A3412]" onClick={() => void onSave({ description, unit, qty, rate }).catch(() => undefined)}>Lưu</button>
            <button type="button" className="font-semibold text-red-700" onClick={() => void onDelete().catch(() => undefined)}>Xóa</button>
          </span>
        )}
      </td>
    </tr>
  );
}
