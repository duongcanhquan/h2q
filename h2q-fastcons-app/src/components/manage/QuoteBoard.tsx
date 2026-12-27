"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { canManageOffice } from "@/lib/construction/duties";
import { canSeeRates } from "@/lib/construction/rules";
import { ChoiceButtons } from "@/components/ui/ChoiceButtons";
import { askConfirm } from "@/components/ui/ConfirmHost";

type Row = { id: string; code: string; title: string; amount: number; status: string; score: number | null; review: string | null; supplier_name: string; project_code: string };
type Rating = { supplier_id: string; supplier_name: string; average: number; count: number };
type Option = { id: string; name?: string; code?: string };
const field = "field text-sm";
const money = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n || 0);
const QUOTE_STATUS: Record<string, string> = { Draft: "Nháp", Sent: "Đã gửi", Accepted: "Đã chọn", Rejected: "Đã loại" };

export function QuoteBoard() {
  const [rows, setRows] = useState<Row[]>([]);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [suppliers, setSuppliers] = useState<Option[]>([]);
  const [projects, setProjects] = useState<Option[]>([]);
  const [admin, setAdmin] = useState(false);
  const [showRates, setShowRates] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ project_code: "", supplier_id: "", code: "", title: "", amount: "" });
  const [scores, setScores] = useState<Record<string, string>>({});
  const [reviews, setReviews] = useState<Record<string, string>>({});

  async function reload(force = false) {
    const [res, session] = await Promise.all([
      getJson("/api/registers/quotes", force),
      getJson("/api/auth/session", force),
    ]);
    const data = (res.body || {}) as { message?: string; rows?: Row[]; ratings?: Rating[]; suppliers?: Option[]; projects?: Option[] };
    if (!res.ok) throw new ApiError(data.message || "Không tải được báo giá.", res.status);
    const who = (session.body || {}) as { app_role?: string; duties?: string[] };
    setRows(data.rows || []);
    setRatings(data.ratings || []);
    setSuppliers(data.suppliers || []);
    setProjects(data.projects || []);
    setAdmin(canManageOffice(who.app_role || "", who.duties || []));
    setShowRates(canSeeRates(who.app_role || "", who.duties || []));
  }

  useEffect(() => {
    reload().catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được báo giá.")).finally(() => setLoading(false));
  }, []);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!form.project_code) return setError("Chọn công trình.");
    const res = await fetch("/api/registers/quotes", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    if (!res.ok) return setError(data.message || "Không tạo được báo giá.");
    setForm({ ...form, code: "", title: "", amount: "" });
    invalidate("/api/registers/quotes");
    await reload(true);
  }

  async function review(id: string, status: string, extra: { score?: string; review?: string } = {}) {
    if (status === "Accepted" && !extra.score) return setError("Chọn điểm từ 1 đến 5.");
    if (status === "Rejected" && !extra.review?.trim()) return setError("Ghi lý do loại.");
    const ask = status === "Accepted" ? "Chọn báo giá này?" : status === "Rejected" ? "Loại báo giá này?" : "Gửi báo giá này để so sánh?";
    if (!(await askConfirm(ask))) return;
    setError("");
    const res = await fetch("/api/registers/quotes", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, score: extra.score ? Number(extra.score) : undefined, review: extra.review }),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    if (!res.ok) return setError(data.message || "Không lưu được đánh giá.");
    invalidate("/api/registers/quotes");
    await reload(true);
  }

  if (loading) return <p className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" /> Đang tải báo giá…</p>;

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      {admin ? (
        <form onSubmit={onCreate} className="grid gap-3 rounded-2xl p-4">
          <ChoiceButtons label="Công trình" value={form.project_code} required changeLabel="Đổi công trình" options={projects.map((row) => ({ id: row.code || "", label: row.code || row.name || "" }))} onChange={(project_code) => setForm({ ...form, project_code })} />
          <ChoiceButtons label="Nhà cung cấp" value={form.supplier_id} empty="Chưa chọn nhà" changeLabel="Đổi nhà" options={suppliers.map((row) => ({ id: row.id, label: row.name || "" }))} onChange={(supplier_id) => setForm({ ...form, supplier_id })} />
          <input className={field} required placeholder="Số báo giá" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          <input className={field} required placeholder="Nội dung" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className={field} placeholder="Giá trị" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <button className="btn btn-primary min-h-12">Tạo báo giá</button>
        </form>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="phone-table overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
          <table className="min-w-full">
            <thead>
              <tr>
                {["Công trình", "Báo giá", "Nhà cung cấp", "Giá trị", "Đánh giá"].map((header) => (
                  <th key={header} className="px-3 py-3 text-left font-medium text-stone-600">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody className="list-rows">
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-slate-100">
                  <td className="px-3 py-3" data-label="Công trình">{row.project_code}</td>
                  <td className="px-3 py-3" data-label="Báo giá">{row.code} · {row.title}</td>
                  <td className="px-3 py-3" data-label="Nhà cung cấp">{row.supplier_name || "—"}</td>
                  <td className="px-3 py-3 text-right" data-label="Giá trị">{showRates ? money(Number(row.amount)) : "—"}</td>
                  <td className="px-3 py-3" data-label="Đánh giá">
                    {QUOTE_STATUS[row.status] || row.status}{row.score ? ` · ${row.score}/5` : ""}{row.review ? ` · ${row.review}` : ""}
                    {admin && row.status === "Draft" ? (
                      <button type="button" className="btn btn-secondary mt-2 min-h-12" onClick={() => void review(row.id, "Sent")}>Gửi so sánh</button>
                    ) : null}
                    {admin && row.status === "Sent" ? (
                      <span className="mt-2 grid gap-2">
                        <span className="phone-chips flex flex-wrap gap-2">
                          {["1", "2", "3", "4", "5"].map((score) => (
                            <button key={score} type="button" className={`btn min-h-11 min-w-11 ${scores[row.id] === score ? "btn-primary" : "btn-secondary"}`} onClick={() => setScores({ ...scores, [row.id]: score })}>{score}</button>
                          ))}
                        </span>
                        <span className="phone-actions flex flex-wrap gap-2">
                          <button type="button" className="btn btn-primary min-h-12" onClick={() => void review(row.id, "Accepted", { score: scores[row.id] })}>Chọn</button>
                          <input className="field min-h-12" placeholder="Lý do loại" value={reviews[row.id] || ""} onChange={(event) => setReviews({ ...reviews, [row.id]: event.target.value })} />
                          <button type="button" className="btn btn-secondary min-h-12" onClick={() => void review(row.id, "Rejected", { review: reviews[row.id] || "" })}>Loại</button>
                        </span>
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <aside className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="section-title mb-3">Điểm nhà cung cấp</h2>
          {ratings.length === 0 ? <p className="text-stone-600">Chưa có đánh giá.</p> : null}
          {ratings.map((row) => (
            <p key={row.supplier_id} className="flex justify-between gap-3 py-2">
              <span className="min-w-0 break-words">{row.supplier_name}</span>
              <span className="shrink-0">{row.average.toFixed(1)} / 5</span>
            </p>
          ))}
        </aside>
      </div>
    </div>
  );
}
