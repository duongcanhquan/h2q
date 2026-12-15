"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { DeskTabs } from "@/components/ui/DeskTabs";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import type { ProjectRow } from "@/lib/domain/types";

const fieldClass = "field text-sm";

type Party = { id: string; name: string };
type Account = { id: string; full_name: string | null; email: string | null };

export function ProjectOffice() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [customers, setCustomers] = useState<Party[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [mode, setMode] = useState<"thuc_dia" | "truc_tiep">("truc_tiep");
  const [picked, setPicked] = useState("");
  const [form, setForm] = useState({
    code: "",
    name: "",
    new_customer_name: "",
    company: "",
    site_address: "",
    expected_start_date: "",
    expected_end_date: "",
    engineer_id: "",
    lead_id: "",
    requirement: "",
    proposal: "",
    caution: "",
    head: "",
  });

  async function reload(force = false) {
    const [listRes, sessionRes, directoryRes] = await Promise.all([
      getJson("/api/projects?all=1", force),
      getJson("/api/auth/session", force),
      getJson("/api/directory", force),
    ]);
    const list = (listRes.body || {}) as { message?: string; projects?: ProjectRow[] };
    if (!listRes.ok) throw new ApiError(list.message || "Không tải được công trình.", listRes.status);
    const session = (sessionRes.body || {}) as { app_role?: string };
    const directory = (directoryRes.body || {}) as { customers?: Party[]; accounts?: Account[] };
    setProjects(list.projects || []);
    setAdmin(session.app_role === "admin");
    if (directoryRes.ok) {
      setCustomers(directory.customers || []);
      setAccounts(directory.accounts || []);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      reload().catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được công trình.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const groups = useMemo(() => {
    const map = new Map<string, ProjectRow[]>();
    for (const project of projects) {
      const key = project.customer?.trim() || "Chưa gắn khách hàng";
      map.set(key, [...(map.get(key) || []), project]);
    }
    return [...map.entries()];
  }, [projects]);

  const shown = picked ? projects.filter((project) => (project.customer?.trim() || "Chưa gắn khách hàng") === picked) : projects;

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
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
          heads: form.head ? [{ title: form.head, detail: form.requirement, requirement: form.requirement, proposal: form.proposal, caution: form.caution }] : [],
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string; code?: string; warning?: string };
      if (!response.ok || !data.code) throw new ApiError(data.message || "Không tạo được công trình.", response.status);
      if (data.warning) setError(data.warning);
      invalidate("/api/projects");
      router.push(`/manage/${encodeURIComponent(data.code)}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không tạo được công trình.");
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang tải công trình…</p>;
  }

  const list = (
    <ProjectList groups={groups} shown={shown} picked={picked} setPicked={setPicked} />
  );
  const createForm = (
        <form onSubmit={onCreate} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 md:grid-cols-4">
          <input className={fieldClass} placeholder="Mã, ví dụ CT-02" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} required />
          <input className={fieldClass} placeholder="Tên công trình" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          <select className={fieldClass} value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
            <option value="">Chọn khách hàng trong kho</option>
            {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
          </select>
          <input className={fieldClass} placeholder="Hoặc tên khách hàng mới" value={form.new_customer_name} onChange={(event) => setForm({ ...form, new_customer_name: event.target.value })} />
          <input className={fieldClass} placeholder="Đơn vị thi công" value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} />
          <input className={fieldClass} placeholder="Địa chỉ hiện trường" value={form.site_address} onChange={(event) => setForm({ ...form, site_address: event.target.value })} />
          <label className="text-xs text-slate-500">Bắt đầu
            <input className={fieldClass} type="date" value={form.expected_start_date} onChange={(event) => setForm({ ...form, expected_start_date: event.target.value })} />
          </label>
          <label className="text-xs text-slate-500">Kết thúc
            <input className={fieldClass} type="date" value={form.expected_end_date} onChange={(event) => setForm({ ...form, expected_end_date: event.target.value })} />
          </label>
          <select className={fieldClass} value={form.lead_id} onChange={(event) => setForm({ ...form, lead_id: event.target.value })}>
            <option value="">Người phụ trách</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.full_name || account.email}</option>)}
          </select>
          <select className={fieldClass} value={mode} onChange={(event) => setMode(event.target.value === "thuc_dia" ? "thuc_dia" : "truc_tiep")}>
            <option value="truc_tiep">Mở thẳng, tạo đầu mục</option>
            <option value="thuc_dia">Gửi kỹ sư đánh giá thực địa</option>
          </select>
          {mode === "thuc_dia" ? (
            <select className={fieldClass} value={form.engineer_id} onChange={(event) => setForm({ ...form, engineer_id: event.target.value })} required>
              <option value="">Kỹ sư thực địa</option>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.full_name || account.email}</option>)}
            </select>
          ) : (
            <input className={fieldClass} placeholder="Đầu mục công việc đầu tiên" value={form.head} onChange={(event) => setForm({ ...form, head: event.target.value })} />
          )}
          <input className={fieldClass} placeholder="Yêu cầu" value={form.requirement} onChange={(event) => setForm({ ...form, requirement: event.target.value })} />
          <input className={fieldClass} placeholder="Đề xuất triển khai" value={form.proposal} onChange={(event) => setForm({ ...form, proposal: event.target.value })} />
          <input className={fieldClass} placeholder="Lưu ý" value={form.caution} onChange={(event) => setForm({ ...form, caution: event.target.value })} />
          <button type="submit" disabled={saving} className="btn btn-primary text-sm disabled:opacity-60">{saving ? "Đang tạo…" : "Mở dự án"}</button>
        </form>
  );

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <DeskTabs tabs={admin ? ["Danh sách", "Mở dự án"] : ["Danh sách"]} children={admin ? [list, createForm] : [list]} />
    </div>
  );
}

function ProjectList({
  groups,
  shown,
  picked,
  setPicked,
}: {
  groups: [string, ProjectRow[]][];
  shown: ProjectRow[];
  picked: string;
  setPicked: (value: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex gap-2 overflow-x-auto">
        <button type="button" onClick={() => setPicked("")} className={`min-h-11 shrink-0 rounded-2xl px-3 text-sm font-semibold ${picked === "" ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-800 ring-1 ring-slate-200"}`}>Tất cả khách</button>
        {groups.map(([name]) => (
          <button key={name} type="button" onClick={() => setPicked(name)} className={`min-h-11 shrink-0 rounded-2xl px-3 text-sm font-semibold ${picked === name ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-800 ring-1 ring-slate-200"}`}>{name}</button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Mã</th>
              <th className="px-4 py-3">Công trình</th>
              <th className="px-4 py-3">Khách hàng</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Tiến độ</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {shown.map((project) => (
              <tr key={project.name} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 font-medium text-slate-900">{project.name}</td>
                <td className="px-4 py-3">{project.project_name}</td>
                <td className="px-4 py-3 text-slate-600">{project.customer || "—"}</td>
                <td className="px-4 py-3">{project.phase_label || "Đang triển khai"}</td>
                <td className="px-4 py-3 text-right">{Math.round(project.percent_complete || 0)}%</td>
                <td className="px-4 py-3 text-right">
                  <span className="space-x-3">
                    <Link href={`/reports?project=${encodeURIComponent(project.name)}`} className="font-semibold text-[#9A3412]">Báo cáo</Link>
                    <Link href={`/manage/${encodeURIComponent(project.name)}`} className="font-semibold text-slate-600">Sổ</Link>
                  </span>
                </td>
              </tr>
            ))}
            {shown.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Chưa có công trình.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
