"use client";

import { Children, cloneElement, FormEvent, isValidElement, useEffect, useState, type ReactElement, type ReactNode } from "react";
import { ApiError } from "@/lib/api/errors";
import { getJson, invalidate } from "@/lib/api/cache";
import { canManageOffice } from "@/lib/construction/duties";
import { canSeeRates } from "@/lib/construction/rules";
import { DeskTabs } from "@/components/ui/DeskTabs";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { ChoiceButtons } from "@/components/ui/ChoiceButtons";
import { askConfirm } from "@/components/ui/ConfirmHost";

type Supplier = { id: string; name: string; tax_code: string | null; phone: string | null; trade: string | null };
type Price = { id: string; name: string; unit: string | null; price: number; effective_on: string; supplier_name: string };
type Control = {
  id: string;
  material: string;
  unit: string;
  project_code: string;
  supplier_name: string;
  planned_qty: number;
  used_qty: number;
  task_subject?: string;
  variance_qty: number;
  variance_amount: number;
};
type Project = { code: string; name: string };
type Task = { id: string; code: string; subject: string; project_code: string };
const field = "field text-sm";
const money = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n || 0);

export function SupplyBoard() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [prices, setPrices] = useState<Price[]>([]);
  const [controls, setControls] = useState<Control[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [admin, setAdmin] = useState(false);
  const [showRates, setShowRates] = useState(false);
  const [error, setError] = useState("");
  const [supplier, setSupplier] = useState({ name: "", tax_code: "", phone: "", trade: "" });
  const [price, setPrice] = useState({ supplier_id: "", name: "", unit: "", price: "", effective_on: "" });
  const [use, setUse] = useState({ project_code: "", task_id: "", material_price_id: "", planned_qty: "", used_qty: "" });

  async function reload(force = false) {
    const [supply, session] = await Promise.all([
      getJson("/api/registers/supply", force),
      getJson("/api/auth/session", force),
    ]);
    const data = (supply.body || {}) as {
      message?: string;
      suppliers?: Supplier[];
      prices?: Price[];
      controls?: Control[];
      projects?: Project[];
      tasks?: Task[];
    };
    if (!supply.ok) throw new ApiError(data.message || "Không tải được vật tư.", supply.status);
    const who = (session.body || {}) as { app_role?: string; duties?: string[] };
    setSuppliers(data.suppliers || []);
    setPrices(data.prices || []);
    setControls(data.controls || []);
    setProjects(data.projects || []);
    setTasks(data.tasks || []);
    setAdmin(canManageOffice(who.app_role || "", who.duties || []));
    setShowRates(canSeeRates(who.app_role || "", who.duties || []));
  }

  useEffect(() => {
    reload().catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được vật tư."));
  }, []);

  async function post(body: unknown) {
    if (!(await askConfirm("Lưu thay đổi vật tư này?"))) return false;
    const res = await fetch("/api/registers/supply", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    if (!res.ok) throw new ApiError(data.message || "Không lưu được.", res.status);
    invalidate("/api/registers/supply");
    await reload(true);
    return true;
  }

  async function onSupplier(event: FormEvent) {
    event.preventDefault();
    setError("");
    try { if (await post({ kind: "supplier", ...supplier })) setSupplier({ name: "", tax_code: "", phone: "", trade: "" }); }
    catch (err) { setError(err instanceof ApiError ? err.message : "Không lưu được nhà cung cấp."); }
  }
  async function onPrice(event: FormEvent) {
    event.preventDefault();
    setError("");
    try { if (await post({ kind: "price", ...price })) setPrice({ ...price, name: "", price: "" }); }
    catch (err) { setError(err instanceof ApiError ? err.message : "Không lưu được giá."); }
  }
  async function onUse(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!use.project_code || !use.material_price_id) return setError("Chọn công trình và nguyên liệu.");
    try { if (await post({ kind: "use", ...use })) setUse({ ...use, planned_qty: "", used_qty: "" }); }
    catch (err) { setError(err instanceof ApiError ? err.message : "Không lưu được kiểm soát."); }
  }

  return (
    <div className="space-y-3">
      {error ? <ErrorBanner message={error} /> : null}
      <DeskTabs tabs={["Nhập", "Bảng số"]}>
      {[
      admin ? (
        <div key="forms" className="grid gap-3 xl:grid-cols-3">
          <form onSubmit={onSupplier} className="grid gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="section-title">Nhà cung cấp</h2>
            <input className={field} required placeholder="Tên" value={supplier.name} onChange={(e) => setSupplier({ ...supplier, name: e.target.value })} />
            <input className={field} placeholder="Ngành hàng" value={supplier.trade} onChange={(e) => setSupplier({ ...supplier, trade: e.target.value })} />
            <input className={field} placeholder="Mã số thuế" value={supplier.tax_code} onChange={(e) => setSupplier({ ...supplier, tax_code: e.target.value })} />
            <input className={field} placeholder="Điện thoại" value={supplier.phone} onChange={(e) => setSupplier({ ...supplier, phone: e.target.value })} />
            <button className="min-h-11 rounded-xl bg-stone-900 font-medium text-white shadow-none">Thêm nhà cung cấp</button>
          </form>
          <form onSubmit={onPrice} className="grid gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="section-title">Giá nguyên liệu</h2>
            <ChoiceButtons label="Nhà cung cấp" value={price.supplier_id} empty="Chưa chọn nhà" changeLabel="Đổi nhà" options={suppliers.map((row) => ({ id: row.id, label: row.name }))} onChange={(supplier_id) => setPrice({ ...price, supplier_id })} />
            <input className={field} required placeholder="Tên nguyên liệu" value={price.name} onChange={(e) => setPrice({ ...price, name: e.target.value })} />
            <input className={field} placeholder="Đơn vị" value={price.unit} onChange={(e) => setPrice({ ...price, unit: e.target.value })} />
            <input className={field} required placeholder="Đơn giá" value={price.price} onChange={(e) => setPrice({ ...price, price: e.target.value })} />
            <input className={field} type="date" value={price.effective_on} onChange={(e) => setPrice({ ...price, effective_on: e.target.value })} />
            <button className="min-h-11 rounded-xl bg-amber-500 font-medium text-stone-900 shadow-none">Nhập giá</button>
          </form>
          <form onSubmit={onUse} className="grid gap-3 rounded-xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="section-title">Định mức cho phép</h2>
            <ChoiceButtons label="Công trình" value={use.project_code} required changeLabel="Đổi công trình" options={projects.map((row) => ({ id: row.code, label: row.name, hint: row.code }))} onChange={(project_code) => setUse({ ...use, project_code, task_id: "" })} />
            <ChoiceButtons label="Hạng mục" value={use.task_id} empty="Không gắn hạng mục" changeLabel="Đổi hạng mục" options={tasks.filter((task) => task.project_code === use.project_code).map((task) => ({ id: task.id, label: task.subject, hint: task.code }))} onChange={(task_id) => setUse({ ...use, task_id })} />
            <ChoiceButtons label="Nguyên liệu" value={use.material_price_id} required changeLabel="Đổi nguyên liệu" options={prices.map((row) => ({ id: row.id, label: row.name }))} onChange={(material_price_id) => setUse({ ...use, material_price_id })} />
            <input className={field} placeholder="Số lượng được phép" value={use.planned_qty} onChange={(e) => setUse({ ...use, planned_qty: e.target.value })} />
            <button className="min-h-11 rounded-xl bg-stone-900 font-medium text-white shadow-none">Ghi định mức</button>
          </form>
        </div>
      ) : <p key="wait" className="rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">Chỉ người quản trị nhập nhà cung cấp và giá. Bảng số ở tab bên cạnh.</p>,
      <div key="tables" className="grid gap-3 lg:grid-cols-2">
        <Table title="Bảng giá" headers={["Nguyên liệu", "Nhà cung cấp", "Đơn giá", "Hiệu lực"]}>
          {prices.map((row) => (
            <tr key={row.id} className="border-b border-slate-100">
              <td className="px-3 py-3">{row.name} {row.unit ? `· ${row.unit}` : ""}</td>
              <td className="px-3 py-3">{row.supplier_name || "—"}</td>
              <td className="px-3 py-3 text-right">{showRates ? money(Number(row.price)) : "—"}</td>
              <td className="px-3 py-3">{String(row.effective_on).slice(0, 10)}</td>
            </tr>
          ))}
        </Table>
        <Table title="Định mức theo hạng mục" headers={["Công trình", "Hạng mục", "Vật tư", "Được phép", "Ước lượng cũ"]}>
          {controls.map((row) => (
            <tr key={row.id} className="border-b border-slate-100">
              <td className="px-3 py-3">{row.project_code}</td>
              <td className="px-3 py-3">{row.task_subject || "—"}</td>
              <td className="px-3 py-3">{row.material}</td>
              <td className="px-3 py-3 text-right">{row.planned_qty}</td>
              <td className="px-3 py-3 text-right">{row.used_qty || "—"}</td>
            </tr>
          ))}
        </Table>
      </div>,
      ]}
      </DeskTabs>
    </div>
  );
}

function Table({ title, headers, children }: { title: string; headers: string[]; children: ReactNode }) {
  return (
    <div className="phone-table overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
      <h2 className="section-title px-3 pt-3">{title}</h2>
      <table className="min-w-full">
        <thead>
          <tr>{headers.map((header) => <th key={header} className="px-3 py-3 text-left font-medium text-stone-600">{header}</th>)}</tr>
        </thead>
        <tbody className="list-rows">
          {Children.map(children, (row) => {
            if (!isValidElement(row)) return row;
            const cells = Children.toArray((row as ReactElement<{ children?: ReactNode }>).props.children);
            return cloneElement(row as ReactElement<{ children?: ReactNode }>, undefined, cells.map((cell, index) => (
              isValidElement(cell) ? cloneElement(cell as ReactElement<{ "data-label"?: string }>, { "data-label": headers[index] || "" }) : cell
            )));
          })}
        </tbody>
      </table>
    </div>
  );
}
