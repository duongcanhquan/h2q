"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";

const TABS = [
  ["customer", "Khách hàng"],
  ["contractor", "Nhà thầu"],
  ["supplier", "Nhà cung cấp"],
  ["worker", "Nhân công"],
  ["engineer", "Kỹ sư"],
] as const;

type Kind = (typeof TABS)[number][0];

type Person = { id: string; full_name: string; phone: string | null; role_title: string | null; profile_id: string | null };
type Party = { id: string; name: string; phone: string | null; tax_code?: string | null; address?: string | null; trade?: string | null; note?: string | null };
type Account = { id: string; full_name: string | null; email: string | null };

type Payload = {
  customers: Party[];
  contractors: Party[];
  suppliers: Party[];
  workers: Person[];
  engineers: Person[];
  accounts: Account[];
};

const empty = { name: "", phone: "", tax_code: "", address: "", trade: "", note: "", role_title: "", profile_id: "" };

export function DirectoryBoard() {
  const [tab, setTab] = useState<Kind>("customer");
  const [data, setData] = useState<Payload | null>(null);
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function reload(force = false) {
    const response = await getJson("/api/directory", force);
    const body = (response.body || {}) as Payload & { message?: string };
    if (!response.ok) throw new ApiError(body.message || "Không tải được kho dữ liệu.", response.status);
    setData(body);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      reload().catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được kho dữ liệu.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/directory", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: tab, ...form }),
      });
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new ApiError(body.message || "Không lưu được.", response.status);
      setForm(empty);
      invalidate("/api/directory");
      await reload(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được.");
    } finally {
      setSaving(false);
    }
  }

  const rows = !data ? [] : tab === "customer" ? data.customers : tab === "contractor" ? data.contractors : tab === "supplier" ? data.suppliers : tab === "worker" ? data.workers : data.engineers;

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <div role="tablist" className="desk-tabs">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={tab === id ? "is-on" : ""}>
            {label}
          </button>
        ))}
      </div>
      {loading ? <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang tải kho dữ liệu…</p> : null}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]">
      <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <input className="field text-sm" placeholder="Tên" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
        <input className="field text-sm" placeholder="Điện thoại" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
        {tab === "customer" || tab === "contractor" || tab === "supplier" ? (
          <input className="field text-sm" placeholder="Mã số thuế" value={form.tax_code} onChange={(event) => setForm({ ...form, tax_code: event.target.value })} />
        ) : null}
        {tab === "customer" ? <input className="field text-sm" placeholder="Địa chỉ" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /> : null}
        {tab === "supplier" ? <input className="field text-sm" placeholder="Ngành hàng" value={form.trade} onChange={(event) => setForm({ ...form, trade: event.target.value })} /> : null}
        {tab === "worker" ? <input className="field text-sm" placeholder="Việc làm" value={form.role_title} onChange={(event) => setForm({ ...form, role_title: event.target.value })} /> : null}
        {tab === "engineer" ? (
          <select className="field text-sm" value={form.profile_id} onChange={(event) => setForm({ ...form, profile_id: event.target.value })}>
            <option value="">Chưa gắn tài khoản đăng nhập</option>
            {(data?.accounts || []).map((account) => (
              <option key={account.id} value={account.id}>{account.full_name || account.email}</option>
            ))}
          </select>
        ) : null}
        <button type="submit" disabled={saving} className="btn btn-primary text-sm">{saving ? "Đang lưu…" : "Thêm vào kho"}</button>
      </form>
      <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Tên</th>
              <th className="px-4 py-3">Điện thoại</th>
              <th className="px-4 py-3">Chi tiết</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={3} className="px-4 py-6 text-slate-500">Chưa có dòng nào.</td></tr>
            ) : null}
            {rows.map((row) => {
              const person = "full_name" in row ? row : null;
              const party = "name" in row ? row : null;
              const detail = [person?.role_title, party && "tax_code" in party ? party.tax_code : "", party && "address" in party ? party.address : "", party && "trade" in party ? party.trade : ""].filter(Boolean).join(" · ");
              return (
                <tr key={row.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-950">{person ? person.full_name : party?.name}</td>
                  <td className="px-4 py-3 text-slate-600">{person?.phone || party?.phone || "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{detail || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      </div>
    </div>
  );
}
