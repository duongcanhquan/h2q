"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { getJson, invalidate } from "@/lib/api/cache";

type Account = { id: string; full_name: string | null; email: string | null };
type Customer = { id: string; name: string };

export function OpenProject({ onCreated, onClose }: { onCreated: (code: string) => void; onClose: () => void }) {
  const router = useRouter();
  const [mode, setMode] = useState<"thuc_dia" | "truc_tiep">("thuc_dia");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [heads, setHeads] = useState<string[]>([]);
  const [head, setHead] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    code: "",
    name: "",
    new_customer_name: "",
    site_address: "",
    expected_start_date: "",
    expected_end_date: "",
    engineer_id: "",
    lead_id: "",
    manager_id: "",
    requirement: "",
    proposal: "",
    caution: "",
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void getJson("/api/directory").then((entry) => {
        const body = (entry.body || {}) as { accounts?: Account[]; customers?: Customer[] };
        if (!entry.ok) return;
        setAccounts(body.accounts || []);
        setCustomers(body.customers || []);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function addHead() {
    const title = head.trim();
    if (!title) return;
    setHeads((rows) => [...rows, title]);
    setHead("");
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          customer_id: customerId,
          mode,
          heads: heads.map((title) => ({ title })),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string; code?: string; survey?: { id?: string }; warning?: string };
      if (!response.ok || !data.code) throw new ApiError(data.message || "Không mở được công trình.", response.status);
      invalidate("/api/projects");
      invalidate("/api/surveys");
      if (data.survey?.id) {
        router.push(`/surveys/${data.survey.id}`);
        return;
      }
      if (data.warning) setError(data.warning);
      onCreated(data.code);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không mở được công trình.");
      setBusy(false);
    }
  }

  const field = "field text-sm";

  return (
    <form onSubmit={onSubmit} className="glass-card space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-950">Mở công trình mới</h2>
        <button type="button" onClick={onClose} className="min-h-11 px-3 text-sm font-semibold text-[#9A3412]">Đóng</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setMode("thuc_dia")} className={`min-h-11 rounded-xl text-sm font-semibold ${mode === "thuc_dia" ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>Giao thực địa</button>
        <button type="button" onClick={() => setMode("truc_tiep")} className={`min-h-11 rounded-xl text-sm font-semibold ${mode === "truc_tiep" ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>Tạo để chuẩn bị</button>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        <input className={field} placeholder="Mã công trình" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} required />
        <input className={field} placeholder="Tên công trình" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
        <select className={field} value={customerId} onChange={(event) => setCustomerId(event.target.value)} aria-label="Khách hàng">
          <option value="">Khách hàng có sẵn</option>
          {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
        </select>
        <input className={field} placeholder="Hoặc khách hàng mới" value={form.new_customer_name} onChange={(event) => setForm({ ...form, new_customer_name: event.target.value })} />
        <input className={`${field} sm:col-span-2`} placeholder="Địa chỉ hiện trường" value={form.site_address} onChange={(event) => setForm({ ...form, site_address: event.target.value })} />
      </div>
      {mode === "thuc_dia" ? (
        <select className={field} value={form.engineer_id} onChange={(event) => setForm({ ...form, engineer_id: event.target.value })} required aria-label="Kỹ sư thực địa">
          <option value="">Kỹ sư đi thực địa</option>
          {accounts.map((account) => <option key={account.id} value={account.id}>{account.full_name || account.email}</option>)}
        </select>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          <p className="sm:col-span-2 text-sm text-slate-600">Công trình ở trạng thái chuẩn bị. Hạng mục có thể gõ ngay hoặc lấy từ dự toán sau. Bấm Bắt đầu chạy khi đã có ngày và ít nhất một hạng mục.</p>
          <select className={field} value={form.lead_id} onChange={(event) => setForm({ ...form, lead_id: event.target.value })} aria-label="Người theo dõi">
            <option value="">Người theo dõi</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.full_name || account.email}</option>)}
          </select>
          <select className={field} value={form.manager_id} onChange={(event) => setForm({ ...form, manager_id: event.target.value })} required aria-label="Người quản lý">
            <option value="">Người quản lý</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.full_name || account.email}</option>)}
          </select>
          <div className="sm:col-span-2 flex gap-2">
            <input className={field} placeholder="Hạng mục" value={head} onChange={(event) => setHead(event.target.value)} />
            <button type="button" onClick={addHead} className="btn btn-secondary shrink-0">Thêm</button>
          </div>
          {heads.length ? <ul className="sm:col-span-2 text-sm text-slate-700">{heads.map((title) => <li key={title}>{title}</li>)}</ul> : null}
          <input className={field} placeholder="Yêu cầu" value={form.requirement} onChange={(event) => setForm({ ...form, requirement: event.target.value })} />
          <input className={field} placeholder="Đề xuất" value={form.proposal} onChange={(event) => setForm({ ...form, proposal: event.target.value })} />
          <input className={`${field} sm:col-span-2`} placeholder="Lưu ý" value={form.caution} onChange={(event) => setForm({ ...form, caution: event.target.value })} />
        </div>
      )}
      <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Đang mở…" : mode === "thuc_dia" ? "Giao thực địa" : "Tạo công trình"}</button>
    </form>
  );
}
