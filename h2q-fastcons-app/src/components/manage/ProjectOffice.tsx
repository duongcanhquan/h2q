"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { DeskTabs } from "@/components/ui/DeskTabs";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { LookupField } from "@/components/ui/LookupField";
import type { ProjectRow } from "@/lib/domain/types";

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
  const [picked, setPicked] = useState("");
  const [sheet, setSheet] = useState<Sheet | null>(null);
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
      getJson("/api/projects?all=1", force),
      getJson("/api/auth/session", force),
      getJson("/api/directory", force),
    ]);
    const list = (listRes.body || {}) as { message?: string; projects?: ProjectRow[] };
    if (!listRes.ok) throw new ApiError(list.message || "Không tải được công trình.", listRes.status);
    const session = (sessionRes.body || {}) as { app_role?: string };
    const directory = (directoryRes.body || {}) as { customers?: Party[]; accounts?: Account[]; workers?: Worker[] };
    setProjects(list.projects || []);
    setAdmin(session.app_role === "admin");
    if (directoryRes.ok) {
      setCustomers(directory.customers || []);
      setAccounts(directory.accounts || []);
      setWorkers(directory.workers || []);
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

  function openSheet(project: ProjectRow) {
    const customerIdMatch = customers.find((customer) => customer.id === project.customer_id)?.id
      || customers.find((customer) => customer.name === (project.customer || ""))?.id
      || "";
    setSheet({
      code: project.name,
      name: project.project_name,
      status: project.status || "Open",
      customer: project.customer || "",
      customerId: customerIdMatch,
      customerCreated: false,
      company: project.company || "",
      address: "",
      start: (project.expected_start_date || "").slice(0, 10),
      end: (project.expected_end_date || "").slice(0, 10),
      summary: "",
      percent: Math.round(project.percent_complete || 0),
      phase: project.phase_label || "Đang triển khai",
    });
    void fetch(`/api/projects/${encodeURIComponent(project.name)}`, { credentials: "include" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) return;
        setSheet((current) => current && current.code === project.name ? {
          ...current,
          name: body.name || current.name,
          status: body.status || current.status,
          customer: body.customer || current.customer,
          customerId: body.customer_id || current.customerId,
          company: body.company || "",
          address: body.site_address || "",
          start: String(body.expected_start_date || "").slice(0, 10),
          end: String(body.expected_end_date || "").slice(0, 10),
          summary: body.summary_note || "",
        } : current);
      })
      .catch(() => undefined);
  }

  async function saveSheet(event: FormEvent) {
    event.preventDefault();
    if (!sheet) return;
    if (!sheet.name.trim()) return;
    if (!window.confirm("Lưu thay đổi công trình này?")) return;
    setSaving(true);
    setError("");
    try {
      const customerName = sheet.customerCreated ? sheet.customer : customers.find((customer) => customer.id === sheet.customerId)?.name || sheet.customer;
      const response = await fetch(`/api/projects/${encodeURIComponent(sheet.code)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: sheet.code,
          name: sheet.name,
          status: sheet.status,
          customer: customerName,
          customer_id: sheet.customerCreated ? "" : sheet.customerId,
          new_customer_name: sheet.customerCreated ? sheet.customer : "",
          company: sheet.company,
          site_address: sheet.address,
          expected_start_date: sheet.start,
          expected_end_date: sheet.end,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new ApiError(data.message || "Không lưu được công trình.", response.status);
      invalidate("/api/projects");
      setSheet(null);
      await reload(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được công trình.");
    } finally {
      setSaving(false);
    }
  }

  const list = (
    <ProjectList groups={groups} shown={shown} picked={picked} setPicked={setPicked} onOpen={openSheet} />
  );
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
          <select className={fieldClass} value={mode} onChange={(event) => setMode(event.target.value === "thuc_dia" ? "thuc_dia" : "truc_tiep")}>
            <option value="truc_tiep">Tạo chi tiết dự án</option>
            <option value="thuc_dia">Gửi kỹ sư đánh giá thực địa</option>
          </select>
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
      {sheet ? (
        <ProjectSheet
          sheet={sheet}
          admin={admin}
          saving={saving}
          customers={customers}
          onRemember={(customer) => setCustomers((rows) => rows.some((row) => row.id === customer.id) ? rows : [...rows, customer])}
          onChange={setSheet}
          onClose={() => setSheet(null)}
          onSave={saveSheet}
        />
      ) : null}
    </div>
  );
}

const STATUSES: [string, string][] = [
  ["Preparing", "Đang chuẩn bị"],
  ["Open", "Đang chạy"],
  ["On Hold", "Tạm dừng"],
  ["Completed", "Hoàn thành"],
];

function ProjectSheet({
  sheet,
  admin,
  saving,
  customers,
  onRemember,
  onChange,
  onClose,
  onSave,
}: {
  sheet: Sheet;
  admin: boolean;
  saving: boolean;
  customers: Party[];
  onRemember: (customer: Party) => void;
  onChange: (next: Sheet) => void;
  onClose: () => void;
  onSave: (event: FormEvent) => void;
}) {
  const known = STATUSES.some(([value]) => value === sheet.status) ? STATUSES : [[sheet.status, sheet.status] as [string, string], ...STATUSES];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={sheet.name} onClick={onClose}>
      <div className="max-h-[min(90dvh,40rem)] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-4 shadow-xl" onClick={(event) => event.stopPropagation()}>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{sheet.code}</p>
        <h2 className="text-xl font-bold text-slate-950">{sheet.name}</h2>
        <p className="mt-1 text-sm text-slate-600">{sheet.phase} · {sheet.percent}%</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div><dt className="text-slate-500">Khách hàng</dt><dd className="font-medium text-slate-900">{sheet.customer || "Chưa gắn"}</dd></div>
          <div><dt className="text-slate-500">Đơn vị</dt><dd className="font-medium text-slate-900">{sheet.company || "—"}</dd></div>
          <div><dt className="text-slate-500">Bắt đầu</dt><dd className="font-medium text-slate-900">{sheet.start || "Chưa có"}</dd></div>
          <div><dt className="text-slate-500">Kết thúc</dt><dd className="font-medium text-slate-900">{sheet.end || "Chưa có"}</dd></div>
        </dl>
        {sheet.address ? <p className="mt-2 text-sm text-slate-700">{sheet.address}</p> : null}
        <p className="mt-2 text-sm text-slate-700">{sheet.summary || "Chưa có nội dung tổng kết."}</p>
        {admin ? (
          <form onSubmit={onSave} className="mt-4 grid gap-2 sm:grid-cols-2">
            <input className={`${fieldClass} sm:col-span-2`} value={sheet.name} onChange={(event) => onChange({ ...sheet, name: event.target.value })} required aria-label="Tên công trình" />
            <LookupField
              label="Khách hàng"
              text={sheet.customer}
              createKind="customer"
              options={customers.map((customer) => ({ id: customer.id, label: customer.name }))}
              onPick={(option) => {
                onRemember({ id: option.id, name: option.label });
                onChange({ ...sheet, customerId: option.id, customer: option.label, customerCreated: false });
              }}
            />
            <select className={fieldClass} value={sheet.status} aria-label="Trạng thái" onChange={(event) => onChange({ ...sheet, status: event.target.value })}>
              {known.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <input className={fieldClass} placeholder="Đơn vị thi công" value={sheet.company} onChange={(event) => onChange({ ...sheet, company: event.target.value })} />
            <input className={fieldClass} placeholder="Địa chỉ" value={sheet.address} onChange={(event) => onChange({ ...sheet, address: event.target.value })} />
            <label className="text-xs text-slate-500">Bắt đầu
              <input className={fieldClass} type="date" value={sheet.start} onChange={(event) => onChange({ ...sheet, start: event.target.value })} />
            </label>
            <label className="text-xs text-slate-500">Kết thúc
              <input className={fieldClass} type="date" value={sheet.end} onChange={(event) => onChange({ ...sheet, end: event.target.value })} />
            </label>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button type="submit" className="btn btn-primary text-sm" disabled={saving}>{saving ? "Đang lưu…" : "Lưu công trình"}</button>
              <Link href={`/manage/${encodeURIComponent(sheet.code)}`} className="btn btn-secondary text-sm">Mở sổ</Link>
              <button type="button" className="btn btn-secondary text-sm" data-quiet onClick={onClose}>Đóng</button>
            </div>
          </form>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/manage/${encodeURIComponent(sheet.code)}`} className="btn btn-secondary text-sm">Mở sổ</Link>
            <button type="button" className="btn btn-secondary text-sm" data-quiet onClick={onClose}>Đóng</button>
          </div>
        )}
      </div>
    </div>
  );
}

type Sheet = {
  code: string;
  name: string;
  status: string;
  customer: string;
  customerId: string;
  customerCreated: boolean;
  company: string;
  address: string;
  start: string;
  end: string;
  summary: string;
  percent: number;
  phase: string;
};

function ProjectList({
  groups,
  shown,
  picked,
  setPicked,
  onOpen,
}: {
  groups: [string, ProjectRow[]][];
  shown: ProjectRow[];
  picked: string;
  setPicked: (value: string) => void;
  onOpen: (project: ProjectRow) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex gap-2 overflow-x-auto">
        <button type="button" data-quiet onClick={() => setPicked("")} className={`min-h-11 shrink-0 rounded-2xl px-3 text-sm font-semibold ${picked === "" ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-800 ring-1 ring-slate-200"}`}>Tất cả khách</button>
        {groups.map(([name]) => (
          <button key={name} type="button" data-quiet onClick={() => setPicked(name)} className={`min-h-11 shrink-0 rounded-2xl px-3 text-sm font-semibold ${picked === name ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-800 ring-1 ring-slate-200"}`}>{name}</button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
        {shown.map((project) => {
          const start = (project.expected_start_date || "").slice(0, 10);
          const end = (project.expected_end_date || "").slice(0, 10);
          return (
            <button key={project.name} type="button" data-quiet onClick={() => onOpen(project)} className="flex w-full items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50">
              <span>
                <span className="block font-semibold text-slate-950">{project.project_name}</span>
                <span className="mt-0.5 block text-sm text-slate-600">{project.name} · {project.customer || "Chưa gắn khách"}</span>
                <span className="mt-0.5 block text-sm text-slate-500">{start || "Chưa có ngày"}{end ? ` → ${end}` : ""}</span>
              </span>
              <span className="shrink-0 text-right text-sm">
                <span className="block font-medium text-slate-800">{project.phase_label || "Đang triển khai"}</span>
                <span className="text-slate-500">{Math.round(project.percent_complete || 0)}%</span>
              </span>
            </button>
          );
        })}
        {shown.length === 0 ? <p className="px-4 py-8 text-center text-sm text-slate-500">Chưa có công trình.</p> : null}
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
