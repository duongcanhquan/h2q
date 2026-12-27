"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { LookupField } from "@/components/ui/LookupField";
import type { BoqItemRow, ProjectWbsData } from "@/lib/domain/types";
import { rowWash } from "@/lib/construction/list-tone";
import { canSeeRates, parseQuantity } from "@/lib/construction/rules";
import { findingCaption, findingForBoq, keepDeskDrafts } from "@/lib/construction/boq-desk";
import { ChoiceButtons } from "@/components/ui/ChoiceButtons";
import { SurveyRefPanel, type SurveyDoc } from "@/components/survey/SurveyRefPanel";
import type { Area, Finding } from "@/components/survey/package-ui";
import { askConfirm } from "@/components/ui/ConfirmHost";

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
  const [showRates, setShowRates] = useState(false);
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
  const [areas, setAreas] = useState<Area[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [documents, setDocuments] = useState<SurveyDoc[]>([]);
  const [approach, setApproach] = useState("");
  const [focusFinding, setFocusFinding] = useState("");
  const [openDoc, setOpenDoc] = useState("");
  const [pane, setPane] = useState<"boq" | "ref">("boq");
  const [drafts, setDrafts] = useState<Record<string, { unit: string; planned_qty: string; rate: string }>>({});

  async function reload(force = false) {
    setError("");
    const projectUrl = `/api/projects/${encodeURIComponent(code)}`;
    const wbsUrl = `/api/projects/${encodeURIComponent(code)}/wbs`;
    const [projectRes, wbsRes, sessionRes, directoryRes, surveyRes] = await Promise.all([
      getJson(projectUrl, force),
      getJson(wbsUrl, force),
      getJson("/api/auth/session", force),
      getJson("/api/directory", force),
      getJson(`/api/projects/${encodeURIComponent(code)}/survey-pack`, force),
    ]);
    const project = (projectRes.body || {}) as ProjectInfo & { message?: string };
    const book = (wbsRes.body || {}) as ProjectWbsData & { message?: string };
    if (!projectRes.ok) throw new ApiError(project.message || "Không tải được công trình.", projectRes.status);
    if (!wbsRes.ok) throw new ApiError(book.message || "Không tải được khối lượng.", wbsRes.status);
    const session = (sessionRes.body || {}) as { app_role?: string; duties?: string[] };
    setInfo(project);
    setWbs(book);
    setAdmin(session.app_role === "superadmin");
    setShowRates(canSeeRates(session.app_role || "", session.duties || []));
    const directory = (directoryRes.body || {}) as { customers?: { id: string; name: string }[] };
    if (directoryRes.ok) setCustomers(directory.customers || []);
    setCustomerCreated(false);
    const survey = (surveyRes.body || {}) as { areas?: Area[]; findings?: Finding[]; documents?: SurveyDoc[]; survey?: { approach?: string; status?: string } | null; message?: string };
    if (!surveyRes.ok) throw new ApiError(survey.message || "Không tải được khảo sát của công trình.", surveyRes.status);
    setAreas(survey.areas || []);
    setFindings(survey.findings || []);
    setDocuments(survey.documents || []);
    setApproach(survey.survey?.approach || "");
    setOpenDoc((current) => current || survey.documents?.[0]?.id || "");
    const manager = session.app_role === "superadmin" || (session.duties || []).includes("quan_ly");
    if (manager && survey.survey?.status === "trien_khai" && !(book.boq_items || []).length) {
      const copyRes = await fetch(`/api/projects/${encodeURIComponent(code)}/survey-pack`, { method: "POST", credentials: "include" });
      const copyBody = (await copyRes.json().catch(() => ({}))) as { message?: string; copied?: number };
      if (!copyRes.ok) setError(copyBody.message || "Không chép được khối lượng sang dự toán.");
      else if (copyBody.copied) {
        const again = await getJson(wbsUrl, true);
        const nextBook = (again.body || {}) as ProjectWbsData & { message?: string };
        if (!again.ok) throw new ApiError(nextBook.message || "Không tải được khối lượng.", again.status);
        setWbs(nextBook);
        setDrafts((current) => keepDeskDrafts(nextBook.boq_items || [], book.boq_items || [], current));
        return;
      }
    }
    setDrafts((current) => keepDeskDrafts(book.boq_items || [], wbs?.boq_items || [], current));
  }

  useEffect(() => {
    reload()
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được sổ công trình."))
      .finally(() => setLoading(false));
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
    if (!(await askConfirm("Lưu thay đổi công trình này?"))) return;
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
    if (!(await askConfirm(task.id ? "Lưu thay đổi hạng mục này?" : "Thêm hạng mục này?"))) return;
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
    if (!(await askConfirm(boq.id ? "Lưu thay đổi công việc này?" : "Thêm công việc này?"))) return;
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
      invalidate(`/api/projects/${encodeURIComponent(code)}/survey-pack`);
      await reload(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được công việc.");
    } finally {
      setSaving(false);
    }
  }

  async function saveDraft(item: BoqItemRow) {
    const draft = drafts[item.name];
    if (!draft) return;
    const qty = parseQuantity(draft.planned_qty);
    const rate = draft.rate.trim() ? parseQuantity(draft.rate) : 0;
    if (!Number.isFinite(qty) || !Number.isFinite(rate)) {
      setError("Khối lượng hoặc đơn giá chưa đúng.");
      return;
    }
    if (!(await askConfirm("Lưu khối lượng dòng này?"))) return;
    setSaving(true);
    setError("");
    try {
      await send(`/api/projects/${encodeURIComponent(code)}/catalog`, "PATCH", {
        kind: "boq",
        id: item.name,
        code: item.code,
        description: item.description,
        unit: draft.unit,
        planned_qty: qty,
        rate,
        task_id: item.task || null,
      });
      await reload(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được công việc.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(kind: "task" | "boq", id: string) {
    if (!(await askConfirm("Xóa dòng này?"))) return;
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
  const areaNames = new Map(areas.map((area) => [area.id, area.name]));
  const finding = findings.find((item) => item.id === focusFinding) || null;
  const showPanel = pane === "ref" || Boolean(focusFinding);
  const panelClass = pane === "ref" ? "" : "hidden lg:block";
  const loose = items.filter((item) => !item.task || !tasks.some((task) => task.name === item.task));

  function findingOf(item: BoqItemRow, taskName = "") {
    return findingForBoq(item, taskName, findings);
  }

  function openFinding(id: string) {
    setFocusFinding(id);
    setPane("ref");
  }

  return (
    <div className={`grid items-start gap-4 ${showPanel ? "lg:grid-cols-[minmax(0,1fr)_22rem]" : ""}`}>
    <div className={`space-y-3 ${pane === "ref" ? "hidden lg:block" : ""}`}>
      {error ? <ErrorBanner message={error} /> : null}
      <div className="flex gap-2 lg:hidden">
        <button type="button" className={`btn min-h-12 flex-1 ${pane === "boq" ? "btn-primary" : "btn-secondary"}`} onClick={() => setPane("boq")}>BOQ</button>
        <button type="button" className={`btn min-h-12 flex-1 ${pane === "ref" ? "btn-primary" : "btn-secondary"}`} onClick={() => setPane("ref")}>Ảnh & tài liệu</button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-slate-950">{info.name}</h2>
          <p className="text-sm text-slate-600">
            {[info.customer, info.site_address].filter(Boolean).join(" · ") || info.code}
            {` · KH ${qty(totals.planned)} · Đã làm ${qty(totals.executed)}${showRates ? ` · ${money(totals.plannedAmount)}` : ""}`}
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
            <div className="grid grid-cols-2 gap-2 md:col-span-2">
              {([["Preparing", "Đang chuẩn bị"], ["Open", "Đang chạy"], ["On Hold", "Tạm dừng"], ["Completed", "Hoàn thành"]] as const).map(([value, label]) => (
                <button key={value} type="button" className={`btn min-h-12 ${info.status === value ? "btn-primary" : "btn-secondary"}`} onClick={() => setInfo({ ...info, status: value })}>{label}</button>
              ))}
            </div>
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
          <h3 className="section-title">Bảng BOQ</h3>
          <div className="phone-actions flex flex-wrap gap-2">
            {admin ? (
              <>
                <button type="button" className="btn btn-secondary text-sm" aria-expanded={composer === "task"} onClick={() => setComposer(composer === "task" ? "" : "task")}>Thêm hạng mục</button>
                <button type="button" className="btn btn-secondary text-sm" aria-expanded={composer === "line"} onClick={() => setComposer(composer === "line" ? "" : "line")}>Thêm việc</button>
              </>
            ) : null}
            {showRates ? <a className="btn btn-secondary text-sm" href={`/api/projects/${encodeURIComponent(info.code)}/boq`}>Tải Excel</a> : null}
            <button type="button" className="btn btn-secondary text-sm" onClick={() => setPane("ref")}>Ảnh & tài liệu</button>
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
            <ChoiceButtons label="Hạng mục" value={boq.task_id} empty="Không gắn hạng mục" changeLabel="Đổi hạng mục" options={tasks.map((row) => ({ id: row.name, label: row.subject }))} onChange={(task_id) => setBoq({ ...boq, task_id })} />
            <input className={fieldClass} placeholder="Mã" value={boq.code} onChange={(e) => setBoq({ ...boq, code: e.target.value })} required />
            <input className={fieldClass} placeholder="Tên công việc" value={boq.description} onChange={(e) => setBoq({ ...boq, description: e.target.value })} required />
            <input className={fieldClass} placeholder="ĐVT" value={boq.unit} onChange={(e) => setBoq({ ...boq, unit: e.target.value })} />
            <input className={fieldClass} placeholder="KL kế hoạch" inputMode="decimal" value={boq.planned_qty} onChange={(e) => setBoq({ ...boq, planned_qty: e.target.value })} />
            <input className={fieldClass} placeholder="Đơn giá" inputMode="decimal" value={boq.rate} onChange={(e) => setBoq({ ...boq, rate: e.target.value })} />
            <button className="btn btn-primary text-sm md:col-span-6" disabled={saving}>{boq.id ? "Lưu công việc" : "Thêm công việc"}</button>
          </form>
        ) : null}
        {tasks.map((row, index) => {
          const lines = items.filter((item) => item.task === row.name);
          return (
            <article key={row.name} className={`overflow-hidden rounded-2xl ring-1 ring-slate-200 ${rowWash(index)}`}>
              <div className="flex items-center gap-2 px-3">
                <button type="button" className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 text-left" aria-expanded={openTask === row.name} onClick={() => setOpenTask(openTask === row.name ? "" : row.name)}>
                  <span className="min-w-0 break-words font-semibold text-slate-950">{row.code ? `${row.code} · ` : ""}{row.subject}</span>
                  <span className="shrink-0 text-sm text-slate-500">{lines.length} việc</span>
                </button>
                {admin ? (
                  <span className="flex shrink-0 gap-1">
                    <button type="button" className="btn btn-secondary min-h-12 px-3 text-sm" onClick={() => { setTask({ id: row.name, code: row.code || "", subject: row.subject }); setComposer("task"); }}>Sửa</button>
                    <button type="button" className="btn btn-secondary min-h-12 px-3 text-sm" onClick={() => void remove("task", row.name)}>Xóa</button>
                  </span>
                ) : null}
              </div>
              {lines.length ? (
                <div className="phone-table">
                <table className="min-w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-2 py-2">Việc</th>
                      <th className="px-2 py-2">ĐVT</th>
                      <th className="px-2 py-2">KL</th>
                      {showRates ? <th className="px-2 py-2">Đơn giá</th> : null}
                      <th className="px-2 py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((item, lineIndex) => {
                      const draft = drafts[item.name] || { unit: item.unit || "", planned_qty: String(item.planned_qty || 0), rate: String(item.rate || 0) };
                      const linked = findingOf(item, row.subject);
                      return (
                        <tr key={item.name} className={`border-t border-white/80 align-top ${rowWash(lineIndex + 1)} ${linked && focusFinding === linked.id ? "bg-amber-50" : ""}`}>
                          <td className="px-2 py-2" data-label="Việc">
                            <p className="font-medium text-slate-900">{item.description}</p>
                            <p className="text-xs text-slate-500">{[item.code, item.executed_qty ? `${qty(Number(item.executed_qty))} đã làm` : ""].filter(Boolean).join(" · ")}</p>
                            {linked ? (
                              <button type="button" className="btn btn-secondary mt-1 min-h-12 w-full text-left text-sm" onClick={() => openFinding(linked.id)}>
                                {findingCaption(areaNames.get(linked.areaId) || "", linked.title, linked.photos.length)}
                              </button>
                            ) : null}
                          </td>
                          <td className="px-2 py-2" data-label="ĐVT">{admin ? <input className={fieldClass} value={draft.unit} onChange={(e) => setDrafts({ ...drafts, [item.name]: { ...draft, unit: e.target.value } })} /> : (item.unit || "—")}</td>
                          <td className="px-2 py-2" data-label="KL">{admin ? <input className={fieldClass} inputMode="decimal" value={draft.planned_qty} onChange={(e) => setDrafts({ ...drafts, [item.name]: { ...draft, planned_qty: e.target.value } })} /> : qty(Number(item.planned_qty || 0))}</td>
                          {showRates ? <td className="px-2 py-2" data-label="Đơn giá">{admin ? <input className={fieldClass} inputMode="decimal" value={draft.rate} onChange={(e) => setDrafts({ ...drafts, [item.name]: { ...draft, rate: e.target.value } })} /> : money(Number(item.rate || 0))}</td> : null}
                          <td className="px-2 py-2" data-label="">
                            {admin ? (
                              <span className="phone-actions flex flex-wrap gap-2">
                                <button type="button" className="btn btn-secondary min-h-12" disabled={saving} onClick={() => void saveDraft(item)}>Lưu</button>
                                <button type="button" className="btn btn-secondary min-h-12" onClick={() => void remove("boq", item.name)}>Xóa</button>
                              </span>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              ) : openTask === row.name ? <p className="px-3 pb-3 text-sm text-slate-500">Hạng mục này chưa có việc.</p> : null}
            </article>
          );
        })}
        {loose.length ? (
          <div className="phone-table rounded-2xl bg-white ring-1 ring-slate-200">
            <p className="px-3 pt-3 text-sm font-semibold text-slate-800">Việc chưa gắn hạng mục</p>
            <table className="min-w-full text-left text-sm">
              <tbody>
                {loose.map((item) => {
                  const draft = drafts[item.name] || { unit: item.unit || "", planned_qty: String(item.planned_qty || 0), rate: String(item.rate || 0) };
                  const linked = findingOf(item);
                  return (
                    <tr key={item.name} className="border-t border-slate-100 align-top">
                      <td className="px-3 py-2" data-label="Việc">
                        <p className="font-medium">{item.description}</p>
                        {linked ? <button type="button" className="btn btn-secondary mt-1 min-h-12 w-full text-left text-sm" onClick={() => openFinding(linked.id)}>{findingCaption(areaNames.get(linked.areaId) || "", linked.title, linked.photos.length)}</button> : null}
                      </td>
                      <td className="px-3 py-2" data-label="ĐVT">{admin ? <input className={fieldClass} value={draft.unit} onChange={(e) => setDrafts({ ...drafts, [item.name]: { ...draft, unit: e.target.value } })} /> : (item.unit || "—")}</td>
                      <td className="px-3 py-2" data-label="KL">{admin ? <input className={fieldClass} inputMode="decimal" value={draft.planned_qty} onChange={(e) => setDrafts({ ...drafts, [item.name]: { ...draft, planned_qty: e.target.value } })} /> : `${qty(Number(item.planned_qty || 0))} ${item.unit || ""}`}</td>
                      {showRates ? <td className="px-3 py-2" data-label="Đơn giá">{admin ? <input className={fieldClass} inputMode="decimal" value={draft.rate} onChange={(e) => setDrafts({ ...drafts, [item.name]: { ...draft, rate: e.target.value } })} /> : money(Number(item.rate || 0))}</td> : null}
                      {admin ? (
                        <td className="px-3 py-2" data-label="">
                          <span className="phone-actions flex flex-wrap gap-2">
                            <button type="button" className="btn btn-secondary min-h-12" disabled={saving} onClick={() => void saveDraft(item)}>Lưu</button>
                            <button type="button" className="btn btn-secondary min-h-12" onClick={() => void remove("boq", item.name)}>Xóa</button>
                          </span>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
        {tasks.length === 0 && items.length === 0 ? <p className="text-sm text-slate-500">Chưa có hạng mục.</p> : null}
      </section>

    </div>
    {showPanel ? (
      <div className={panelClass}>
        <SurveyRefPanel
          finding={finding}
          areas={areas}
          documents={documents}
          approach={approach}
          openDoc={openDoc}
          onOpenDoc={setOpenDoc}
          onClose={() => { setFocusFinding(""); setPane("boq"); }}
        />
      </div>
    ) : (
      <p className="hidden text-sm text-slate-500 lg:block">Bấm tên vấn đề dưới việc để mở ảnh, ghi chú và tài liệu bên phải.</p>
    )}
    </div>
  );
}

