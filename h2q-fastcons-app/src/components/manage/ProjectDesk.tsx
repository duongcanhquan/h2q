"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { LookupField } from "@/components/ui/LookupField";
import type { BoqItemRow, ProjectWbsData } from "@/lib/domain/types";

const fieldClass = "field text-sm";

type ProjectInfo = {
  code: string;
  name: string;
  status: string;
  company: string | null;
  customer: string | null;
  expected_start_date: string | null;
  expected_end_date: string | null;
  summary_note?: string;
  site_address?: string;
};

function money(value: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value || 0);
}

function qty(value: number) {
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 }).format(value || 0);
}

function day(value: string | null) {
  return value ? value.slice(0, 10) : "";
}

export function ProjectDesk({ code }: { code: string }) {
  const router = useRouter();
  const [info, setInfo] = useState<ProjectInfo | null>(null);
  const [wbs, setWbs] = useState<ProjectWbsData | null>(null);
  const [admin, setAdmin] = useState(false);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [customerCreated, setCustomerCreated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [task, setTask] = useState({ id: "", code: "", subject: "" });
  const [boq, setBoq] = useState({ id: "", code: "", description: "", unit: "", planned_qty: "", rate: "", task_id: "" });
  const [infoOpen, setInfoOpen] = useState(false);
  const [composer, setComposer] = useState<"" | "task" | "line">("");
  const [openTask, setOpenTask] = useState("");

  async function reload(force = false) {
    const projectUrl = `/api/projects/${encodeURIComponent(code)}`;
    const wbsUrl = `/api/projects/${encodeURIComponent(code)}/wbs`;
    const [projectRes, wbsRes, sessionRes, directoryRes] = await Promise.all([
      getJson(projectUrl, force),
      getJson(wbsUrl, force),
      getJson("/api/auth/session", force),
      getJson("/api/directory", force),
    ]);
    const project = (projectRes.body || {}) as ProjectInfo & { message?: string };
    const book = (wbsRes.body || {}) as ProjectWbsData & { message?: string };
    if (!projectRes.ok) throw new ApiError(project.message || "Không tải được công trình.", projectRes.status);
    if (!wbsRes.ok) throw new ApiError(book.message || "Không tải được khối lượng.", wbsRes.status);
    const session = (sessionRes.body || {}) as { app_role?: string };
    setInfo(project);
    setWbs(book);
    setAdmin(session.app_role === "admin");
    const directory = (directoryRes.body || {}) as { customers?: { id: string; name: string }[] };
    if (directoryRes.ok) setCustomers(directory.customers || []);
    setCustomerCreated(false);
  }

  useEffect(() => {
    const t = window.setTimeout(() => {
      reload()
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được sổ công trình."))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(t);
  }, [code]);

  const totals = useMemo(() => {
    const items = wbs?.boq_items || [];
    return items.reduce(
      (sum, item) => {
        const planned = Number(item.planned_qty || 0);
        const rate = Number(item.rate || 0);
        const executed = Number(item.executed_qty || 0);
        sum.planned += planned;
        sum.executed += executed;
        sum.accepted += Number(item.accepted_qty || 0);
        sum.plannedAmount += planned * rate;
        sum.executedAmount += executed * rate;
        return sum;
      },
      { planned: 0, executed: 0, accepted: 0, plannedAmount: 0, executedAmount: 0 },
    );
  }, [wbs]);

  async function send(path: string, method: string, body?: unknown) {
    const response = await fetch(path, {
      method,
      credentials: "include",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = (await response.json().catch(() => ({}))) as { message?: string; code?: string };
    if (!response.ok) throw new ApiError(data.message || "Không lưu được.", response.status);
    invalidate("/api/projects");
    return data;
  }

  async function onSaveProject(event: FormEvent) {
    event.preventDefault();
    if (!info) return;
    if (!window.confirm("Lưu thay đổi công trình này?")) return;
    setSaving(true);
    setError("");
    try {
      const matched = customers.find((item) => item.name === info.customer);
      const saved = await send(`/api/projects/${encodeURIComponent(code)}`, "PATCH", {
        ...info,
        customer_id: customerCreated ? "" : matched?.id || "",
        new_customer_name: customerCreated ? info.customer : "",
      });
      if (saved.code && saved.code !== code) {
        router.replace(`/manage/${encodeURIComponent(saved.code)}`);
        return;
      }
      await reload(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được công trình.");
    } finally {
      setSaving(false);
    }
  }

  async function onSaveTask(event: FormEvent) {
    event.preventDefault();
    if (!task.subject.trim()) return;
    if (!window.confirm(task.id ? "Lưu thay đổi hạng mục này?" : "Thêm hạng mục này?")) return;
    setSaving(true);
    setError("");
    try {
      const path = `/api/projects/${encodeURIComponent(code)}/catalog`;
      if (task.id) await send(path, "PATCH", { kind: "task", ...task, status: "Open" });
      else await send(path, "POST", { kind: "task", code: task.code, subject: task.subject });
      setTask({ id: "", code: "", subject: "" });
      setComposer("");
      await reload(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được hạng mục.");
    } finally {
      setSaving(false);
    }
  }

  async function onSaveBoq(event: FormEvent) {
    event.preventDefault();
    if (!boq.description.trim()) return;
    if (!window.confirm(boq.id ? "Lưu thay đổi công việc này?" : "Thêm công việc này?")) return;
    setSaving(true);
    setError("");
    try {
      const path = `/api/projects/${encodeURIComponent(code)}/catalog`;
      const payload = {
        kind: "boq",
        id: boq.id,
        code: boq.code,
        description: boq.description,
        unit: boq.unit,
        planned_qty: Number(boq.planned_qty || 0),
        rate: Number(boq.rate || 0),
        task_id: boq.task_id || null,
      };
      if (boq.id) await send(path, "PATCH", payload);
      else await send(path, "POST", payload);
      setBoq({ id: "", code: "", description: "", unit: "", planned_qty: "", rate: "", task_id: "" });
      setComposer("");
      await reload(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được công việc.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(kind: "task" | "boq", id: string) {
    if (!window.confirm("Xóa dòng này?")) return;
    setError("");
    try {
      await send(`/api/projects/${encodeURIComponent(code)}/catalog?kind=${kind}&id=${encodeURIComponent(id)}`, "DELETE");
      await reload(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không xóa được.");
    }
  }

  if (loading || !info || !wbs) {
    return loading ? (
      <p className="flex items-center gap-2 text-sm text-slate-600">
        <Loader2 className="size-4 animate-spin" /> Đang tải sổ…
      </p>
    ) : (
      <ErrorBanner message={error || "Không tải được sổ."} />
    );
  }

  const tasks = wbs.tasks || [];
  const items = wbs.boq_items || [];

  return (
    <div className="space-y-3">
      {error ? <ErrorBanner message={error} /> : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-slate-950">{info.name}</h2>
          <p className="text-sm text-slate-600">
            {[info.customer, info.site_address].filter(Boolean).join(" · ") || info.code}
            {` · KH ${qty(totals.planned)} · Đã làm ${qty(totals.executed)} · ${money(totals.plannedAmount)}`}
          </p>
        </div>
        {admin ? (
          <button type="button" className="btn btn-secondary text-sm" aria-expanded={infoOpen} onClick={() => setInfoOpen((open) => !open)}>
            {infoOpen ? "Đóng thông tin" : "Sửa thông tin"}
          </button>
        ) : null}
      </div>

      {infoOpen ? (
      <section>
          <form onSubmit={onSaveProject} className="grid gap-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200 md:grid-cols-2">
            <input className={fieldClass} value={info.code} onChange={(e) => setInfo({ ...info, code: e.target.value })} required />
            <input className={fieldClass} value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} required />
            <select className={fieldClass} value={info.status} onChange={(e) => setInfo({ ...info, status: e.target.value })}>
              <option value="Preparing">Đang chuẩn bị</option>
              <option value="Open">Đang chạy</option>
              <option value="On Hold">Tạm dừng</option>
              <option value="Completed">Hoàn thành</option>
            </select>
            <LookupField
              label="Khách hàng"
              text={info.customer || ""}
              createKind="customer"
              options={customers.map((item) => ({ id: item.id, label: item.name }))}
              onPick={(option) => {
                setCustomers((rows) => rows.some((row) => row.id === option.id) ? rows : [...rows, { id: option.id, name: option.label }]);
                setCustomerCreated(false);
                setInfo({ ...info, customer: option.label });
              }}
            />
            <input className={fieldClass} placeholder="Đơn vị thi công" value={info.company || ""} onChange={(e) => setInfo({ ...info, company: e.target.value })} />
            <label className="text-xs text-slate-500">
              Bắt đầu
              <input className={fieldClass} type="date" value={day(info.expected_start_date)} onChange={(e) => setInfo({ ...info, expected_start_date: e.target.value })} />
            </label>
            <label className="text-xs text-slate-500">
              Kết thúc
              <input className={fieldClass} type="date" value={day(info.expected_end_date)} onChange={(e) => setInfo({ ...info, expected_end_date: e.target.value })} />
            </label>
            <button type="submit" disabled={saving} className="btn btn-primary text-sm disabled:opacity-60 md:col-span-2">
              Lưu công trình
            </button>
          </form>
      </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900">Hạng mục</h3>
          <div className="flex flex-wrap gap-2">
            {admin ? (
              <>
                <button type="button" className="btn btn-secondary text-sm" aria-expanded={composer === "task"} onClick={() => setComposer(composer === "task" ? "" : "task")}>Thêm hạng mục</button>
                <button type="button" className="btn btn-secondary text-sm" aria-expanded={composer === "line"} onClick={() => setComposer(composer === "line" ? "" : "line")}>Thêm việc</button>
              </>
            ) : null}
            <a className="btn btn-secondary text-sm" href={`/api/projects/${encodeURIComponent(info.code)}/boq`}>Tải Excel</a>
            {admin ? (
              <label className="btn btn-secondary cursor-pointer text-sm">
                Nhập Excel
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (!file) return;
                    const body = new FormData();
                    body.set("file", file);
                    setSaving(true);
                    setError("");
                    void fetch(`/api/projects/${encodeURIComponent(info.code)}/boq`, { method: "POST", body, credentials: "include" })
                      .then(async (response) => {
                        const data = (await response.json().catch(() => ({}))) as { message?: string };
                        if (!response.ok) throw new Error(data.message || "Không nhập được file.");
                        await reload(true);
                      })
                      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Không nhập được file."))
                      .finally(() => setSaving(false));
                  }}
                />
              </label>
            ) : null}
          </div>
        </div>
        {admin && composer === "task" ? (
          <form onSubmit={onSaveTask} className="grid gap-2 md:grid-cols-[8rem_1fr_auto]">
            <input className={fieldClass} placeholder="Mã HM" value={task.code} onChange={(e) => setTask({ ...task, code: e.target.value })} required />
            <input className={fieldClass} placeholder="Tên hạng mục" value={task.subject} onChange={(e) => setTask({ ...task, subject: e.target.value })} required />
            <button className="btn btn-primary text-sm" disabled={saving}>{task.id ? "Lưu hạng mục" : "Thêm hạng mục"}</button>
          </form>
        ) : null}
        {admin && composer === "line" ? (
          <form onSubmit={onSaveBoq} className="grid gap-2 md:grid-cols-6">
            <select className={fieldClass} value={boq.task_id} onChange={(e) => setBoq({ ...boq, task_id: e.target.value })}>
              <option value="">Hạng mục</option>
              {tasks.map((row) => (
                <option key={row.name} value={row.name}>{row.subject}</option>
              ))}
            </select>
            <input className={fieldClass} placeholder="Mã" value={boq.code} onChange={(e) => setBoq({ ...boq, code: e.target.value })} required />
            <input className={fieldClass} placeholder="Tên công việc" value={boq.description} onChange={(e) => setBoq({ ...boq, description: e.target.value })} required />
            <input className={fieldClass} placeholder="ĐVT" value={boq.unit} onChange={(e) => setBoq({ ...boq, unit: e.target.value })} />
            <input className={fieldClass} placeholder="KL kế hoạch" inputMode="decimal" value={boq.planned_qty} onChange={(e) => setBoq({ ...boq, planned_qty: e.target.value })} />
            <input className={fieldClass} placeholder="Đơn giá" inputMode="decimal" value={boq.rate} onChange={(e) => setBoq({ ...boq, rate: e.target.value })} />
            <button className="btn btn-primary text-sm md:col-span-6" disabled={saving}>{boq.id ? "Lưu công việc" : "Thêm công việc"}</button>
          </form>
        ) : null}
        {tasks.map((row) => {
          const lines = items.filter((item) => item.task === row.name);
          return (
            <article key={row.name} className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
              <div className="flex items-center gap-2 px-3">
                <button type="button" className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 text-left" aria-expanded={openTask === row.name} onClick={() => setOpenTask(openTask === row.name ? "" : row.name)}>
                  <span className="truncate font-semibold text-slate-950">{row.code ? `${row.code} · ` : ""}{row.subject}</span>
                  <span className="shrink-0 text-sm text-slate-500">{lines.length} việc</span>
                </button>
                {admin ? (
                  <span className="flex shrink-0 gap-1">
                    <button type="button" className="min-h-11 px-2 text-sm font-semibold text-amber-800" onClick={() => { setTask({ id: row.name, code: row.code || "", subject: row.subject }); setComposer("task"); }}>Sửa</button>
                    <button type="button" className="min-h-11 px-2 text-sm font-semibold text-red-700" onClick={() => void remove("task", row.name)}>Xóa</button>
                  </span>
                ) : null}
              </div>
              {openTask === row.name && lines.length ? (
                <table className="min-w-full text-left text-sm">
                  <tbody>
                    {lines.map((item) => (
                      <BoqLine
                        key={item.name}
                        item={item}
                        admin={admin}
                        onEdit={() => {
                          setComposer("line");
                          setBoq({
                            id: item.name,
                            code: item.code || "",
                            description: item.description || "",
                            unit: item.unit || "",
                            planned_qty: String(item.planned_qty || 0),
                            rate: String(item.rate || 0),
                            task_id: item.task || "",
                          });
                        }}
                        onDelete={() => void remove("boq", item.name)}
                      />
                    ))}
                  </tbody>
                </table>
              ) : null}
            </article>
          );
        })}
        {tasks.length === 0 ? <p className="text-sm text-slate-500">Chưa có hạng mục.</p> : null}
      </section>

      <ProjectFiles code={info.code} />
    </div>
  );
}

function ProjectFiles({ code }: { code: string }) {
  const [rows, setRows] = useState<{ id: string; title: string; file_url: string; taken_on: string }[]>([]);
  const [note, setNote] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetch(`/api/documents?project=${encodeURIComponent(code)}`, { credentials: "include" })
        .then(async (response) => {
          const body = (await response.json().catch(() => ({}))) as { message?: string; rows?: { id: string; title: string; file_url: string; taken_on: string }[] };
          if (!response.ok) {
            setNote(body.message || "");
            return;
          }
          setRows(body.rows || []);
        })
        .catch(() => setNote(""));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [code]);

  return (
    <section className="flex flex-wrap items-center gap-2">
      <h3 className="text-base font-semibold text-slate-900">Tài liệu</h3>
      {rows.map((row) => (
        <a key={row.id} href={row.file_url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-xl bg-white px-3 text-sm font-medium text-slate-800 ring-1 ring-slate-200">
          {row.title}
        </a>
      ))}
      {rows.length === 0 ? <p className="text-sm text-slate-500">{note || "Chưa có"}</p> : null}
      <label className="btn btn-secondary cursor-pointer text-sm">
        Thêm tệp
        <input
          type="file"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            const body = new FormData();
            body.set("file", file);
            body.set("kind", "tep");
            body.set("title", file.name || "Tài liệu");
            body.set("project_code", code);
            void fetch("/api/documents", { method: "POST", body, credentials: "include" })
              .then(async (response) => {
                const data = (await response.json().catch(() => ({}))) as { message?: string };
                if (!response.ok) {
                  setNote(data.message || "Không lưu được tệp.");
                  return;
                }
                const fresh = await fetch(`/api/documents?project=${encodeURIComponent(code)}`, { credentials: "include" });
                const list = (await fresh.json().catch(() => ({}))) as { rows?: { id: string; title: string; file_url: string; taken_on: string }[] };
                if (fresh.ok) setRows(list.rows || []);
              })
              .catch(() => setNote("Không lưu được tệp."));
          }}
        />
      </label>
    </section>
  );
}

function BoqLine({
  item,
  admin,
  onEdit,
  onDelete,
}: {
  item: BoqItemRow;
  admin: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const planned = Number(item.planned_qty || 0);
  const rate = Number(item.rate || 0);
  const done = Number(item.executed_qty || 0);
  return (
    <tr className="border-t border-slate-100">
      <td className="px-3 py-2">
        <p className="font-medium text-slate-900">{item.description}</p>
        <p className="text-xs text-slate-500">{[item.code, item.unit, `${qty(planned)} KH`, done ? `${qty(done)} đã làm` : "", money(planned * rate)].filter(Boolean).join(" · ")}</p>
      </td>
      <td className="px-2 py-2 text-right whitespace-nowrap">
        {admin ? (
          <span>
            <button type="button" onClick={onEdit} className="min-h-11 px-2 text-sm font-semibold text-amber-800">Sửa</button>
            <button type="button" onClick={onDelete} className="min-h-11 px-2 text-sm font-semibold text-red-700">Xóa</button>
          </span>
        ) : null}
      </td>
    </tr>
  );
}
