"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { DeskTabs } from "@/components/ui/DeskTabs";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { LookupField } from "@/components/ui/LookupField";
import type { ProjectRow } from "@/lib/domain/types";
import { foldSearch } from "@/lib/construction/supplier-catalog";
import { rowWash } from "@/lib/construction/list-tone";

const fieldClass = "field text-sm";

type Party = { id: string; name: string };
type Account = { id: string; full_name: string | null; email: string | null };
type Worker = { id: string; full_name: string; role_title: string | null };
type Picked = { id: string; name: string };

export function ProjectOffice() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [customers, setCustomers] = useState<Party[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [crew, setCrew] = useState<Picked[]>([]);
  const [bosses, setBosses] = useState<Picked[]>([]);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [customerPick, setCustomerPick] = useState({ id: "", name: "", created: false });
  const [leadName, setLeadName] = useState("");
  const [engineerName, setEngineerName] = useState("");
  const [mode, setMode] = useState<"thuc_dia" | "truc_tiep">("truc_tiep");
  const [form, setForm] = useState({
    code: "",
    name: "",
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
      getJson("/api/projects?all=1&lite=1", force),
      getJson("/api/auth/session", force),
      getJson("/api/directory", force),
    ]);
    const list = (listRes.body || {}) as { message?: string; projects?: ProjectRow[] };
    if (!listRes.ok) throw new ApiError(list.message || "Không tải được công trình.", listRes.status);
    const session = (sessionRes.body || {}) as { app_role?: string };
    const directory = (directoryRes.body || {}) as { customers?: Party[]; accounts?: Account[]; workers?: Worker[] };
    setProjects(list.projects || []);
    setAdmin(session.app_role === "superadmin");
    if (directoryRes.ok) {
      setCustomers(directory.customers || []);
      setAccounts(directory.accounts || []);
      setWorkers(directory.workers || []);
    }
  }

  useEffect(() => {
    reload().catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được công trình.")).finally(() => setLoading(false));
  }, []);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    if (customerPick.name && !customerPick.id && !customerPick.created) {
      setError("Chọn khách hàng trong danh sách, hoặc bấm Tạo mới khi không thấy.");
      return;
    }
    if (mode === "thuc_dia" && !form.engineer_id) {
      setError("Gõ tên và chọn kỹ sư có trong danh sách.");
      return;
    }
    if (mode === "truc_tiep" && !bosses.length) {
      setError("Gõ tên và chọn kỹ sư quản lý có trong danh sách.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          customer_id: customerPick.id,
          customer: customerPick.name,
          new_customer_name: customerPick.created ? customerPick.name : "",
          mode,
          manager_id: bosses[0]?.id || "",
          manager_ids: bosses.map((person) => person.id),
          worker_ids: crew.map((person) => person.id),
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

  const list = <ProjectList projects={projects} />;
  const createForm = (
        <form onSubmit={onCreate} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 md:grid-cols-4">
          <input className={fieldClass} placeholder="Mã, ví dụ CT-02" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} required />
          <input className={fieldClass} placeholder="Tên công trình" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          <LookupField
            label="Khách hàng"
            text={customerPick.name}
            createKind="customer"
            options={customers.map((customer) => ({ id: customer.id, label: customer.name }))}
            onPick={(option) => {
              setCustomers((rows) => rows.some((row) => row.id === option.id) ? rows : [...rows, { id: option.id, name: option.label }]);
              setCustomerPick({ id: option.id, name: option.label, created: false });
            }}
          />
          <input className={fieldClass} placeholder="Đơn vị thi công" value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} />
          <input className={fieldClass} placeholder="Địa chỉ hiện trường" value={form.site_address} onChange={(event) => setForm({ ...form, site_address: event.target.value })} />
          <label className="text-xs text-slate-500">Bắt đầu
            <input className={fieldClass} type="date" value={form.expected_start_date} onChange={(event) => setForm({ ...form, expected_start_date: event.target.value })} />
          </label>
          <label className="text-xs text-slate-500">Kết thúc
            <input className={fieldClass} type="date" value={form.expected_end_date} onChange={(event) => setForm({ ...form, expected_end_date: event.target.value })} />
          </label>
          <LookupField
            label="Người phụ trách"
            placeholder="Gõ tên người phụ trách"
            text={leadName}
            options={accounts.map((account) => ({ id: account.id, label: account.full_name || account.email || "Không tên", hint: account.email || "" }))}
            onPick={(option) => { setLeadName(option.label); setForm({ ...form, lead_id: option.id }); }}
          />
          <div className="grid grid-cols-2 gap-2 md:col-span-4">
            <button type="button" className={`btn min-h-12 ${mode === "truc_tiep" ? "btn-primary" : "btn-secondary"}`} onClick={() => setMode("truc_tiep")}>Tạo chi tiết dự án</button>
            <button type="button" className={`btn min-h-12 ${mode === "thuc_dia" ? "btn-primary" : "btn-secondary"}`} onClick={() => setMode("thuc_dia")}>Gửi kỹ sư đánh giá thực địa</button>
          </div>
          {mode === "thuc_dia" ? (
            <LookupField
              label="Kỹ sư thực địa"
              placeholder="Gõ tên kỹ sư"
              text={engineerName}
              options={accounts.map((account) => ({ id: account.id, label: account.full_name || account.email || "Không tên", hint: account.email || "" }))}
              onPick={(option) => { setEngineerName(option.label); setForm({ ...form, engineer_id: option.id }); }}
            />
          ) : (
            <>
              <input className={fieldClass} placeholder="Đầu mục công việc đầu tiên" value={form.head} onChange={(event) => setForm({ ...form, head: event.target.value })} />
              <div>
                <LookupField
                  key={bosses.map((person) => person.id).join()}
                  label="Kỹ sư quản lý"
                  placeholder="Gõ tên kỹ sư quản lý"
                  text=""
                  options={accounts.filter((account) => !bosses.some((person) => person.id === account.id)).map((account) => ({ id: account.id, label: account.full_name || account.email || "Không tên", hint: account.email || "" }))}
                  onPick={(option) => setBosses((rows) => [...rows, { id: option.id, name: option.label }])}
                />
                <PickedNames rows={bosses} onRemove={(id) => setBosses((rows) => rows.filter((person) => person.id !== id))} />
              </div>
              <div>
                <LookupField
                  key={crew.map((person) => person.id).join()}
                  label="Nhân công"
                  placeholder="Gõ tên nhân công"
                  text=""
                  createKind="worker"
                  options={workers.filter((worker) => !crew.some((person) => person.id === worker.id)).map((worker) => ({ id: worker.id, label: worker.full_name, hint: worker.role_title || "" }))}
                  onPick={(option) => {
                    setWorkers((rows) => rows.some((row) => row.id === option.id) ? rows : [...rows, { id: option.id, full_name: option.label, role_title: option.hint || null }]);
                    setCrew((rows) => rows.some((row) => row.id === option.id) ? rows : [...rows, { id: option.id, name: option.label }]);
                  }}
                />
                <PickedNames rows={crew} onRemove={(id) => setCrew((rows) => rows.filter((person) => person.id !== id))} />
              </div>
            </>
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

function ProjectList({ projects }: { projects: ProjectRow[] }) {
  const [query, setQuery] = useState("");
  const [customer, setCustomer] = useState<string | null>(null);
  const visible = useMemo(() => {
    const text = foldSearch(query);
    if (!text) return projects;
    return projects.filter((project) => foldSearch(`${project.project_name || ""} ${project.name} ${project.customer || ""}`).includes(text));
  }, [projects, query]);
  const customers = useMemo(() => {
    const map = new Map<string, ProjectRow[]>();
    for (const project of visible) {
      const key = project.customer?.trim() || "Chưa gắn khách hàng";
      map.set(key, [...(map.get(key) || []), project]);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], "vi"));
  }, [visible]);
  const sites = visible
    .filter((project) => customer == null || customer === "" || (project.customer?.trim() || "Chưa gắn khách hàng") === customer)
    .sort((a, b) => (a.project_name || a.name).localeCompare(b.project_name || b.name, "vi"));

  return (
    <div className="space-y-3">
      {customer != null ? (
        <button type="button" className="flex min-h-12 w-full items-center justify-between rounded-2xl bg-white px-4 text-left ring-1 ring-slate-200 lg:hidden" onClick={() => setCustomer(null)}>
          <span className="text-sm font-semibold text-slate-950">{customer || "Tất cả khách"}</span>
          <span className="text-sm font-semibold text-[#9A3412]">Đổi khách</span>
        </button>
      ) : (
        <label className="flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200">
          <Search className="size-4 shrink-0 text-slate-500" aria-hidden />
          <input className="min-h-12 w-full bg-transparent text-base outline-none" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm khách hoặc công trình" aria-label="Tìm công trình" />
        </label>
      )}
      <div className="flex w-full min-w-0 flex-col gap-3 lg:flex-row lg:items-stretch">
        <section className={`glass-card flex w-full min-w-0 flex-col overflow-hidden lg:max-h-[calc(100dvh-13rem)] lg:w-[16rem] lg:shrink-0 ${customer != null ? "max-lg:hidden" : ""}`}>
          <h2 className="section-title border-b border-white/70 px-3 py-2">Khách hàng</h2>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <button type="button" data-quiet aria-pressed={customer === ""} onClick={() => setCustomer("")} className={`mx-2 my-1 flex min-h-12 w-[calc(100%-1rem)] items-center rounded-xl px-3 py-2 text-left text-sm ring-1 ring-slate-200 ${customer === "" ? "bg-[#EA580C] font-semibold text-[#111111]" : "bg-white text-slate-900"}`}>Tất cả</button>
            {customers.map(([name, list], index) => (
              <button key={name} type="button" data-quiet aria-pressed={customer === name} onClick={() => setCustomer(name)} className={`mx-2 my-1 flex min-h-12 w-[calc(100%-1rem)] items-start gap-2 rounded-xl px-3 py-2 text-left text-sm ring-1 ring-slate-200 ${customer === name ? "bg-[#EA580C] font-semibold text-[#111111]" : `${rowWash(index)} text-slate-900`}`}>
                <span className="min-w-0 flex-1 break-words">{name}</span>
                <span className={`shrink-0 text-xs ${customer === name ? "text-[#111111]" : "text-slate-500"}`}>{list.length}</span>
              </button>
            ))}
            {customers.length === 0 ? <p className="px-3 py-3 text-sm text-slate-500">Không thấy tên này.</p> : null}
          </div>
        </section>
        <section className={`glass-card flex w-full min-w-0 flex-1 flex-col overflow-hidden lg:max-h-[calc(100dvh-13rem)] ${customer != null ? "" : "max-lg:hidden"}`}>
          <h2 className="section-title border-b border-white/70 px-3 py-2">Công trình</h2>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {sites.map((project, index) => (
              <Link key={project.name} href={`/manage/${encodeURIComponent(project.name)}`} className={`mx-2 my-1 flex min-h-11 w-[calc(100%-1rem)] items-start rounded-xl px-3 py-2 text-left text-slate-900 ring-1 ring-slate-200 ${rowWash(index)}`}>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold break-words">{project.project_name || project.name}</span>
                  <span className="mt-0.5 block text-xs text-slate-600">{project.customer || "Chưa gắn khách hàng"} · {project.phase_label || project.name}</span>
                </span>
              </Link>
            ))}
            {sites.length === 0 ? <p className="px-3 py-3 text-sm text-slate-500">Không có công trình.</p> : null}
          </div>
        </section>
      </div>
    </div>
  );
}

function PickedNames({ rows, onRemove }: { rows: Picked[]; onRemove: (id: string) => void }) {
  if (!rows.length) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {rows.map((person) => (
        <li key={person.id} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-slate-50 px-3 text-sm ring-1 ring-slate-200">
          {person.name}
          <button type="button" data-quiet className="font-semibold text-[#9A3412]" onClick={() => onRemove(person.id)}>Bỏ</button>
        </li>
      ))}
    </ul>
  );
}
