"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { canManageOffice } from "@/lib/construction/duties";

type Project = { id: string; code: string; name: string };
type Party = { id: string; name: string; tax_code: string | null; phone: string | null };
type Row = {
  id: string;
  code: string;
  title: string;
  status: string;
  retention_percent: number;
  party_name: string;
  project_code: string;
  contract_value: number;
  retention_amount: number;
  payable: number;
};
const field = "field text-sm";
const money = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n || 0);
const ORDER_STATUS: Record<string, string> = { Draft: "Nháp", Active: "Đang thực hiện", Closed: "Đã kết thúc" };

export function ContractBoard({ projectCode = "" }: { projectCode?: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [admin, setAdmin] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [party, setParty] = useState({ name: "", tax_code: "", phone: "" });
  const [order, setOrder] = useState({ project_code: projectCode, subcontractor_id: "", code: "", title: "", retention_percent: "5", description: "", unit: "", qty: "", rate: "" });

  async function reload(force = false) {
    const [res, session] = await Promise.all([
      getJson("/api/registers/contracts", force),
      getJson("/api/auth/session", force),
    ]);
    const data = (res.body || {}) as { message?: string; rows?: Row[]; parties?: Party[]; projects?: Project[] };
    if (!res.ok) throw new ApiError(data.message || "Không tải được giao thầu.", res.status);
    const who = (session.body || {}) as { app_role?: string; duties?: string[] };
    setRows(data.rows || []);
    setParties(data.parties || []);
    setProjects(data.projects || []);
    setAdmin(canManageOffice(who.app_role || "", who.duties || []));
  }

  useEffect(() => {
    const t = window.setTimeout(() => {
      reload().catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được giao thầu.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  async function post(body: unknown) {
    if (!window.confirm("Lưu thay đổi giao thầu này?")) return false;
    const res = await fetch("/api/registers/contracts", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    if (!res.ok) throw new ApiError(data.message || "Không lưu được.", res.status);
    invalidate("/api/registers/contracts");
    return true;
  }

  async function onParty(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const saved = await post({ kind: "party", ...party });
      if (!saved) return;
      setParty({ name: "", tax_code: "", phone: "" });
      await reload(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được thầu phụ.");
    }
  }

  async function move(id: string, status: "Active" | "Closed") {
    if (!window.confirm(status === "Active" ? "Kích hoạt hợp đồng này?" : "Kết thúc hợp đồng này?")) return;
    setError("");
    const res = await fetch("/api/registers/contracts", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    if (!res.ok) return setError(data.message || "Không chuyển được trạng thái hợp đồng.");
    invalidate("/api/registers/contracts");
    await reload(true);
  }

  async function onOrder(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const saved = await post(order);
      if (!saved) return;
      setOrder({ ...order, code: "", title: "", description: "", qty: "", rate: "" });
      await reload(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được hợp đồng.");
    }
  }

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang tải giao thầu…</p>;

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <p className="text-sm text-slate-600">Hợp đồng mới ở Nháp và chưa đưa vào thanh toán. Có khối lượng, tỷ lệ giữ lại từ 0 đến 100, thì bấm Kích hoạt. Hồ sơ thanh toán thầu phụ chỉ thấy hợp đồng đang thực hiện và lấy đúng tỷ lệ này. Xong việc thì bấm Kết thúc. Hợp đồng đã kết thúc không lập hồ sơ mới.</p>
      {projectCode ? (
        <p className="text-sm text-slate-700">
          Đang xem công trình <b>{projectCode}</b>. <Link className="font-semibold text-blue-700" href="/contracts">Xem mọi công trình</Link>
        </p>
      ) : null}
      {admin ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={onParty} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h3 className="font-semibold">Thầu phụ</h3>
            <input className={field} placeholder="Tên" required value={party.name} onChange={(e) => setParty({ ...party, name: e.target.value })} />
            <input className={field} placeholder="Mã số thuế" value={party.tax_code} onChange={(e) => setParty({ ...party, tax_code: e.target.value })} />
            <input className={field} placeholder="Điện thoại" value={party.phone} onChange={(e) => setParty({ ...party, phone: e.target.value })} />
            <button className="min-h-11 rounded-xl bg-slate-900 text-sm font-semibold text-white">Thêm thầu phụ</button>
          </form>
          <form onSubmit={onOrder} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 md:grid-cols-2">
            <h3 className="font-semibold md:col-span-2">Hợp đồng giao thầu</h3>
            <select className={field} required value={order.project_code} onChange={(e) => setOrder({ ...order, project_code: e.target.value })}>
              <option value="">Công trình</option>
              {(projectCode ? projects.filter((project) => project.code === projectCode) : projects).map((project) => <option key={project.id} value={project.code}>{project.code}</option>)}
            </select>
            <select className={field} required value={order.subcontractor_id} onChange={(e) => setOrder({ ...order, subcontractor_id: e.target.value })}>
              <option value="">Thầu phụ</option>
              {parties.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
            <input className={field} placeholder="Số hợp đồng" required value={order.code} onChange={(e) => setOrder({ ...order, code: e.target.value })} />
            <input className={field} placeholder="Tên hợp đồng" required value={order.title} onChange={(e) => setOrder({ ...order, title: e.target.value })} />
            <input className={field} placeholder="% giữ lại" value={order.retention_percent} onChange={(e) => setOrder({ ...order, retention_percent: e.target.value })} />
            <input className={field} placeholder="Dòng khối lượng" value={order.description} onChange={(e) => setOrder({ ...order, description: e.target.value })} />
            <input className={field} placeholder="ĐVT" value={order.unit} onChange={(e) => setOrder({ ...order, unit: e.target.value })} />
            <input className={field} placeholder="Khối lượng" value={order.qty} onChange={(e) => setOrder({ ...order, qty: e.target.value })} />
            <input className={field} placeholder="Đơn giá" value={order.rate} onChange={(e) => setOrder({ ...order, rate: e.target.value })} />
            <button className="min-h-11 rounded-xl bg-amber-500 text-sm font-semibold text-slate-900 md:col-span-2">Tạo hợp đồng</button>
          </form>
        </div>
      ) : null}
      <div className="phone-table overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
        <table className="min-w-[860px] w-full text-sm">
          <thead className="border-b text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-3 text-left">Hợp đồng</th>
              <th className="px-3 py-3 text-left">Thầu phụ</th>
              <th className="px-3 py-3 text-left">Công trình</th>
              <th className="px-3 py-3 text-right">Giá trị</th>
              <th className="px-3 py-3 text-right">Giữ lại</th>
              <th className="px-3 py-3 text-right">Được thanh toán</th>
              <th className="px-3 py-3 text-left">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="list-rows">
            {(projectCode ? rows.filter((row) => row.project_code === projectCode) : rows).map((row) => (
              <tr key={row.id} className="border-b border-slate-100">
                <td className="px-3 py-3" data-label="Hợp đồng">{row.code} · {row.title}</td>
                <td className="px-3 py-3" data-label="Thầu phụ">{row.party_name}</td>
                <td className="px-3 py-3" data-label="Công trình">{row.project_code}</td>
                <td className="px-3 py-3 text-right" data-label="Giá trị">{money(row.contract_value)}</td>
                <td className="px-3 py-3 text-right" data-label="Giữ lại">{row.retention_percent}% · {money(row.retention_amount)}</td>
                <td className="px-3 py-3 text-right" data-label="Được thanh toán">{money(row.payable)}</td>
                <td className="px-3 py-3" data-label="Trạng thái">
                  {ORDER_STATUS[row.status] || row.status}
                  {admin && row.status === "Draft" ? (
                    <button type="button" className="ml-3 font-semibold text-amber-700" onClick={() => void move(row.id, "Active")}>Kích hoạt</button>
                  ) : null}
                  {admin && row.status === "Active" ? (
                    <button type="button" className="ml-3 font-semibold text-slate-700" onClick={() => void move(row.id, "Closed")}>Kết thúc</button>
                  ) : null}
                </td>
              </tr>
            ))}
            {(projectCode ? rows.filter((row) => row.project_code === projectCode) : rows).length === 0 ? <tr><td colSpan={7} className="px-3 py-8 text-center text-slate-500" data-label="">Chưa có hợp đồng giao thầu.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
