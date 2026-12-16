"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { useCarryProject } from "@/lib/construction/use-carry-project";

type Project = { name: string; project_name?: string };
type Slip = { id: string; slipCode: string; description: string; quantity: number; rate: number; amount: number };
type Change = { id: string; code: string; title: string; amount: number };
type Contract = { id: string; code: string; retention_percent: number };
type Certificate = {
  id: string;
  code: string;
  status: string;
  periodFrom: string;
  periodTo: string;
  retentionPercent: number;
  gross: number;
  retentionAmount: number;
  net: number;
  lines: { description: string; amount: number }[];
};

const STATUS: Record<string, string> = { draft: "Nháp", submitted: "Đã trình", confirmed: "Đã xác nhận", cancelled: "Đã hủy" };

function statusTone(status: string) {
  if (status === "confirmed") return "bg-emerald-100 text-emerald-800";
  if (status === "submitted") return "bg-[#FFF7ED] text-[#9A3412]";
  if (status === "cancelled") return "bg-slate-200 text-slate-600";
  return "bg-white text-slate-800 ring-1 ring-slate-300";
}
const money = (value: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value || 0);

export function PaymentBoard({ initialProject = "" }: { initialProject?: string }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState("");
  useCarryProject(project);
  const [slips, setSlips] = useState<Slip[]>([]);
  const [changes, setChanges] = useState<Change[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [pickedSlips, setPickedSlips] = useState<string[]>([]);
  const [pickedChanges, setPickedChanges] = useState<string[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [retention, setRetention] = useState("0");
  const [recovery, setRecovery] = useState("0");
  const [advanceLeft, setAdvanceLeft] = useState(0);
  const [returnReason, setReturnReason] = useState("");
  const [advanceAmount, setAdvanceAmount] = useState("");
  const [advanceDate, setAdvanceDate] = useState("");
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [workOrderId, setWorkOrderId] = useState("");
  const [admin, setAdmin] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function load(code = project || initialProject) {
    const [list, session] = await Promise.all([
      getJson("/api/projects?all=1&lite=1"),
      getJson("/api/auth/session"),
    ]);
    const projectsBody = (list.body || {}) as { message?: string; projects?: Project[] };
    if (!list.ok) throw new ApiError(projectsBody.message || "Không tải được công trình.", list.status);
    const rows = projectsBody.projects || [];
    setProjects(rows);
    const who = (session.body || {}) as { app_role?: string; duties?: string[] };
    const duties = who.duties || [];
    setAdmin(who.app_role === "admin" || duties.includes("ke_toan") || duties.includes("ke_toan_truong"));
    const next = rows.some((row) => row.name === code) ? code : rows[0]?.name || "";
    setProject(next);
    if (!next) return;
    const res = await getJson(`/api/payments?projectId=${encodeURIComponent(next)}`, true);
    const body = (res.body || {}) as { message?: string; slips?: Slip[]; changes?: Change[]; certificates?: Certificate[]; workOrders?: Contract[]; advanceLeft?: number };
    if (!res.ok) throw new ApiError(body.message || "Không tải được hồ sơ thanh toán.", res.status);
    setAdvanceLeft(Number(body.advanceLeft || 0));
    setContracts(body.workOrders || []);
    setSlips(body.slips || []);
    setChanges(body.changes || []);
    setCertificates(body.certificates || []);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      load()
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được thanh toán."))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    if (!window.confirm("Lập hồ sơ thanh toán này?")) return;
    setBusy(true);
    setError("");
    const res = await fetch("/api/payments", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: project,
        periodFrom: from,
        periodTo: to,
        retentionPercent: Number(retention || 0),
        advanceRecovery: Number(recovery || 0),
        workOrderId,
        measurementIds: pickedSlips,
        scopeChangeIds: pickedChanges,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    setBusy(false);
    if (!res.ok) return setError(data.message || "Không lập được hồ sơ.");
    setPickedSlips([]);
    setPickedChanges([]);
    invalidate("/api/payments");
    await load(project);
  }

  async function act(id: string, action: "submit" | "confirm" | "return" | "cancel", reason = "") {
    const ask = action === "submit" ? "Trình hồ sơ này?" : action === "confirm" ? "Xác nhận hồ sơ này?" : action === "return" ? "Trả hồ sơ này?" : "Hủy hồ sơ này?";
    if (action === "return" && !reason.trim()) {
      setError("Nhập lý do trả hồ sơ.");
      return;
    }
    if (!window.confirm(ask)) return;
    setError("");
    const res = await fetch(`/api/payments/${id}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reason }),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    if (!res.ok) return setError(data.message || "Không cập nhật được hồ sơ.");
    invalidate("/api/payments");
    await load(project);
  }

  function toggle(list: string[], id: string, setList: (ids: string[]) => void) {
    setList(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  return (
    <div className="space-y-4">
      <label className="block space-y-2">
        <span className="text-sm font-medium text-slate-700">Công trình</span>
        <select
          className="field"
          value={project}
          onChange={(event) => {
            setProject(event.target.value);
            setLoading(true);
            load(event.target.value)
              .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được thanh toán."))
              .finally(() => setLoading(false));
          }}
        >
          {projects.map((row) => (
            <option key={row.name} value={row.name}>
              {row.name} — {row.project_name || row.name}
            </option>
          ))}
        </select>
      </label>
      {error ? <ErrorBanner message={error} /> : null}
      {loading ? <p className="text-sm text-slate-600">Đang tải…</p> : null}

      <div className="grid items-start gap-4 xl:grid-cols-2">
      {admin ? (
        <form onSubmit={onCreate} className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Từ ngày</span>
              <input className="field" type="date" required value={from} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Đến ngày</span>
              <input className="field" type="date" required value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Giữ lại %</span>
              <input className="field" inputMode="decimal" value={retention} disabled={Boolean(workOrderId)} onChange={(event) => setRetention(event.target.value)} />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Thu hồi tạm ứng</span>
              <input className="field" inputMode="numeric" value={recovery} onChange={(event) => setRecovery(event.target.value)} />
            </label>
          </div>
          <div className="space-y-2 rounded-xl bg-[#FFF7ED] p-3">
            <h2 className="text-sm font-bold text-[#9A3412]">Tạm ứng đã nhận</h2>
            <p className="text-sm text-slate-700">Còn lại <b className="tabular-nums">{money(advanceLeft)}</b></p>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700">Số tiền</span>
                <input className="field" inputMode="numeric" value={advanceAmount} onChange={(event) => setAdvanceAmount(event.target.value)} />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700">Ngày nhận</span>
                <input className="field" type="date" value={advanceDate} onChange={(event) => setAdvanceDate(event.target.value)} />
              </label>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                void fetch("/api/payments", {
                  method: "POST",
                  credentials: "include",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "advance", projectId: project, amount: Number(advanceAmount), receivedOn: advanceDate }),
                }).then(async (res) => {
                  const data = (await res.json().catch(() => ({}))) as { message?: string };
                  if (!res.ok) return setError(data.message || "Không ghi được tạm ứng.");
                  setAdvanceAmount("");
                  invalidate("/api/payments");
                  await load(project);
                });
              }}
            >
              Ghi tạm ứng đã nhận
            </button>
          </div>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Thanh toán cho</span>
            <select className="field" value={workOrderId} onChange={(event) => setWorkOrderId(event.target.value)}>
              <option value="">Chủ đầu tư — dùng % vừa nhập</option>
              {contracts.map((contract) => (
                <option key={contract.id} value={contract.id}>
                  Thầu phụ {contract.code} — giữ {contract.retention_percent}% theo hợp đồng
                </option>
              ))}
            </select>
          </label>
          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-slate-800">Nghiệm thu đã chứng nhận</legend>
            {slips.length === 0 ? <p className="text-sm text-slate-500">Chưa có phiếu nghiệm thu để đưa vào hồ sơ.</p> : null}
            <div className="list-rows space-y-2">
              {slips.map((slip) => (
                <label key={slip.id} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm ring-1 ring-slate-200">
                  <input type="checkbox" className="size-5 shrink-0" checked={pickedSlips.includes(slip.id)} onChange={() => toggle(pickedSlips, slip.id, setPickedSlips)} />
                  <span className="min-w-0 flex-1">{slip.slipCode} — {slip.description}</span>
                  <b className="shrink-0 tabular-nums">{money(slip.amount)}</b>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-slate-800">Phát sinh đã duyệt</legend>
            {changes.length === 0 ? <p className="text-sm text-slate-500">Không có phát sinh đã duyệt còn lại.</p> : null}
            <div className="list-rows space-y-2">
              {changes.map((change) => (
                <label key={change.id} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm ring-1 ring-slate-200">
                  <input type="checkbox" className="size-5 shrink-0" checked={pickedChanges.includes(change.id)} onChange={() => toggle(pickedChanges, change.id, setPickedChanges)} />
                  <span className="min-w-0 flex-1">{change.code} — {change.title}</span>
                  <b className="shrink-0 tabular-nums">{money(change.amount)}</b>
                </label>
              ))}
            </div>
          </fieldset>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            Lập hồ sơ
          </button>
        </form>
      ) : (
        <p className="text-sm text-slate-600">Chỉ kế toán lập và xác nhận hồ sơ. Bạn vẫn xem được các hồ sơ của công trình.</p>
      )}

      <ul className="list-rows space-y-3">
        {certificates.map((certificate) => (
          <li key={certificate.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-bold text-slate-900">{certificate.code}</p>
                <p className="text-sm text-slate-500">
                  {certificate.periodFrom} → {certificate.periodTo}
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusTone(certificate.status)}`}>{STATUS[certificate.status] || certificate.status}</span>
            </div>
            <p className="mt-2 text-sm text-slate-700">
              Thành tiền {money(certificate.gross)} · giữ lại {certificate.retentionPercent}% ({money(certificate.retentionAmount)}) · còn {money(certificate.net)}
            </p>
            <ul className="list-rows mt-2 space-y-1 text-sm text-slate-600">
              {certificate.lines.map((line, index) => (
                <li key={`${certificate.id}-${index}`}>
                  {line.description} — {money(line.amount)}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <a className="btn btn-secondary" href={`/api/payments/${certificate.id}/sheet`}>
                Tải Excel
              </a>
              {admin && certificate.status === "draft" ? (
                <button type="button" className="btn btn-secondary" onClick={() => void act(certificate.id, "submit")}>
                  Trình duyệt
                </button>
              ) : null}
              {admin && (certificate.status === "draft" || certificate.status === "submitted") ? (
                <button type="button" className="btn btn-primary" onClick={() => void act(certificate.id, "confirm")}>
                  Xác nhận
                </button>
              ) : null}
              {admin && certificate.status === "draft" ? (
                <button type="button" className="btn btn-secondary" onClick={() => void act(certificate.id, "cancel")}>
                  Hủy nháp
                </button>
              ) : null}
            </div>
            {admin && certificate.status === "submitted" ? (
              <label className="mt-3 block space-y-2">
                <span className="text-sm font-medium text-slate-700">Lý do trả hồ sơ</span>
                <input className="field" value={returnReason} onChange={(event) => setReturnReason(event.target.value)} placeholder="Ghi lý do trước khi trả" />
                <button type="button" className="btn btn-secondary" onClick={() => void act(certificate.id, "return", returnReason)}>
                  Trả lại
                </button>
              </label>
            ) : null}
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}
