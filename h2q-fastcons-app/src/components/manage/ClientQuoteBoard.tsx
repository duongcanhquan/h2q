"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { asCover, asIndirect, asQuoteLines, blankCover, blankIndirect, lineMoney, quoteRollup, type QuoteCover, type QuoteIndirect, type QuoteKind, type QuoteLine } from "@/lib/construction/client-quote";
import { getJson } from "@/lib/api/cache";
import { useCarryProject } from "@/lib/construction/use-carry-project";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";

type Listed = { id: string; code: string; title: string };

const money = (value: number) => new Intl.NumberFormat("vi-VN").format(Math.round(value || 0));

export function ClientQuoteBoard({ initialProject = "" }: { initialProject?: string }) {
  const [project, setProject] = useState(initialProject);
  const [projects, setProjects] = useState<{ code: string; name: string }[]>([]);
  const [list, setList] = useState<Listed[]>([]);
  const [id, setId] = useState("");
  const [title, setTitle] = useState("");
  const [cover, setCover] = useState<QuoteCover>(blankCover());
  const [indirect, setIndirect] = useState<QuoteIndirect>(blankIndirect());
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [locked, setLocked] = useState(false);
  const [same, setSame] = useState<string[]>([]);
  useCarryProject(project);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      Promise.all([
        getJson("/api/projects?all=1&lite=1"),
        getJson("/api/auth/session"),
      ]).then(([list, session]) => {
        const body = (list.body || {}) as { projects?: { name: string; project_name?: string }[] };
        const access = (session.body || {}) as { app_role?: string };
        const rows = (body.projects || []) as { name: string; project_name?: string }[];
        setProjects(rows.map((row) => ({ code: row.name, name: row.project_name || row.name })));
        setAdmin(access.app_role === "admin");
      }).catch(() => setError("Không tải được danh sách công trình.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!project || !admin) return;
    const timer = window.setTimeout(() => {
      void fetch(`/api/client-quotes?project=${encodeURIComponent(project)}`, { credentials: "include" })
        .then(async (response) => {
          const body = await response.json().catch(() => ({}));
          if (!response.ok) throw new ApiError(body.message || "Không tải được báo giá.", response.status);
          setList(body.rows || []);
          setLocked(Boolean(body.locked));
        })
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được báo giá."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [project, admin]);

  async function openQuote(quoteId: string) {
    setError("");
    const response = await fetch(`/api/client-quotes/${quoteId}`, { credentials: "include" });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(body.message || "Không mở được báo giá.");
      return;
    }
    setId(quoteId);
    setTitle(body.title || "");
    setCover(asCover(body.cover));
    setIndirect(asIndirect(body.indirect));
    setLines(asQuoteLines(body.lines));
    setLocked(Boolean(body.locked));
    setSame(Array.isArray(body.same) ? body.same : []);
  }

  async function createQuote() {
    setError("");
    const response = await fetch("/api/client-quotes", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ project, title: title || "Báo giá" }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(body.message || "Không tạo được báo giá.");
      return;
    }
    setList((rows) => [{ id: body.id, code: body.code, title: title || "Báo giá" }, ...rows]);
    await openQuote(body.id);
  }

  async function save() {
    if (!window.confirm("Lưu thay đổi báo giá này?")) return;
    setError("");
    setNotice("");
    const response = await fetch(`/api/client-quotes/${id}`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, cover, indirect, lines }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(body.message || "Không lưu được báo giá.");
      return;
    }
    setNotice("Đã lưu. Xuất Excel để có đủ 3 sheet: bìa, tổng hợp và chi tiết.");
  }

  function add(kind: QuoteKind) {
    const count = lines.filter((line) => line.kind === kind).length + 1;
    setLines([...lines, {
      id: `${kind}-${Date.now()}`,
      kind,
      stt: kind === "group" ? ["I", "II", "III", "IV"][count - 1] || String(count) : String(count),
      description: kind === "group" ? "Nhóm mới" : kind === "area" ? "Hạng mục mới" : "",
      spec: "",
      unit: kind === "item" ? "m2" : "",
      qty: kind === "item" ? 1 : 0,
      materialRate: 0,
      laborRate: 0,
    }]);
  }

  const roll = useMemo(() => {
    const direct = lines.filter((line) => line.kind === "item").reduce((sum, line) => sum + lineMoney(line).total, 0);
    return quoteRollup(direct, indirect);
  }, [lines, indirect]);

  if (loading) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở báo giá…</p>;
  if (!admin) return <p className="rounded-2xl bg-white px-4 py-3 text-sm text-slate-700 ring-1 ring-slate-200">Báo giá theo mẫu 3 sheet chỉ admin dùng.</p>;

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      {notice ? <p className="rounded-2xl bg-[#FFF7ED] px-4 py-3 text-sm text-[#9A3412]">{notice}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        {initialProject ? null : (
          <select className="field max-w-md text-sm" value={project} onChange={(event) => { setProject(event.target.value); setId(""); }}>
            <option value="">Chọn công trình</option>
            {projects.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}
          </select>
        )}
        <button type="button" className="btn btn-primary text-sm" disabled={!project || locked} onClick={() => void createQuote()}>Tạo báo giá</button>
        {list.map((item) => (
          <button key={item.id} type="button" className={`min-h-11 rounded-2xl px-3 text-sm font-semibold ${id === item.id ? "bg-[#EA580C] text-[#111111]" : "bg-white ring-1 ring-slate-200"}`} onClick={() => void openQuote(item.id)}>{item.code}</button>
        ))}
      </div>
      {id ? (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.45fr)_20rem]">
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input className="field max-w-xl text-sm" value={title} onChange={(event) => setTitle(event.target.value)} aria-label="Tên công việc" readOnly={locked} />
              {same.length ? <p className="w-full text-sm text-amber-800">Trùng dự toán: {same.join(", ")}</p> : null}
              <div className="flex flex-wrap gap-2">
                {locked ? <p className="text-sm text-slate-600">Công trình đã chạy. Báo giá chỉ xem.</p> : (
                  <>
                    <button type="button" className="btn btn-secondary text-sm" onClick={() => add("group")}>Thêm nhóm</button>
                    <button type="button" className="btn btn-secondary text-sm" onClick={() => add("area")}>Thêm hạng mục</button>
                    <button type="button" className="btn btn-secondary text-sm" onClick={() => add("item")}>Thêm dòng</button>
                    <button type="button" className="btn btn-primary text-sm" onClick={() => void save()}>Lưu</button>
                  </>
                )}
                <a className="btn btn-secondary text-sm" href={`/api/client-quotes/${id}?format=xlsx`}>Xuất Excel</a>
              </div>
            </div>
            <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
              <table className="min-w-[920px] w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-2 py-2">STT</th>
                    <th className="px-2 py-2">Nội dung</th>
                    <th className="px-2 py-2">Thông số</th>
                    <th className="px-2 py-2">ĐV</th>
                    <th className="px-2 py-2">SL</th>
                    <th className="px-2 py-2">VL</th>
                    <th className="px-2 py-2">NC</th>
                    <th className="px-2 py-2 text-right">Tổng</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, index) => (
                    <tr key={line.id} className="border-t border-slate-100">
                      <td className="px-2 py-1"><input className="field text-sm" value={line.stt} readOnly={locked} onChange={(event) => edit(index, { stt: event.target.value })} /></td>
                      <td className="px-2 py-1"><input className="field text-sm font-semibold" value={line.description} readOnly={locked} onChange={(event) => edit(index, { description: event.target.value })} /></td>
                      <td className="px-2 py-1">{line.kind === "item" ? <textarea className="field min-h-11 py-2 text-sm" value={line.spec} readOnly={locked} onChange={(event) => edit(index, { spec: event.target.value })} /> : null}</td>
                      <td className="px-2 py-1">{line.kind === "item" ? <input className="field w-16 text-sm" value={line.unit} readOnly={locked} onChange={(event) => edit(index, { unit: event.target.value })} /> : null}</td>
                      <td className="px-2 py-1">{line.kind === "item" ? <input className="field w-20 text-sm" inputMode="decimal" value={String(line.qty)} readOnly={locked} onChange={(event) => edit(index, { qty: Number(event.target.value) || 0 })} /> : null}</td>
                      <td className="px-2 py-1">{line.kind === "item" ? <input className="field w-24 text-sm" inputMode="decimal" value={String(line.materialRate)} readOnly={locked} onChange={(event) => edit(index, { materialRate: Math.round(Number(event.target.value) || 0) })} /> : null}</td>
                      <td className="px-2 py-1">{line.kind === "item" ? <input className="field w-24 text-sm" inputMode="decimal" value={String(line.laborRate)} readOnly={locked} onChange={(event) => edit(index, { laborRate: Math.round(Number(event.target.value) || 0) })} /> : null}</td>
                      <td className="px-2 py-1 text-right whitespace-nowrap">
                        {line.kind === "item" ? money(lineMoney(line).total) : line.kind === "group" ? "Nhóm" : "Mục"}
                        {locked ? null : <button type="button" className="ml-2 font-semibold text-red-700" onClick={() => setLines(lines.filter((item) => item.id !== line.id))}>Xóa</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <aside className="space-y-3">
            <fieldset disabled={locked} className="space-y-3 disabled:opacity-80">
            <section className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
              <h3 className="font-semibold">Bìa</h3>
              <Field label="Số" value={cover.number} onChange={(number) => setCover({ ...cover, number })} />
              <Field label="Ngày" value={cover.date} onChange={(date) => setCover({ ...cover, date })} />
              <Field label="Gửi tới" value={cover.client} onChange={(client) => setCover({ ...cover, client })} />
              <Field label="Địa chỉ" value={cover.address} onChange={(address) => setCover({ ...cover, address })} />
              <Field label="Thanh toán" value={cover.payment} onChange={(payment) => setCover({ ...cover, payment })} />
              <Field label="Hiệu lực" value={cover.validity} onChange={(validity) => setCover({ ...cover, validity })} />
              <Field label="Tiến độ" value={cover.schedule} onChange={(schedule) => setCover({ ...cover, schedule })} />
              <Field label="Người lập" value={cover.submittedBy} onChange={(submittedBy) => setCover({ ...cover, submittedBy })} />
              <Field label="Người duyệt" value={cover.approvedBy} onChange={(approvedBy) => setCover({ ...cover, approvedBy })} />
            </section>
            <section className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
              <h3 className="font-semibold">Chi phí gián tiếp</h3>
              <Num label="Thiết kế" value={indirect.design} onChange={(design) => setIndirect({ ...indirect, design })} />
              <Num label="Vận chuyển" value={indirect.transport} onChange={(transport) => setIndirect({ ...indirect, transport })} />
              <Num label="Thông quan" value={indirect.customs} onChange={(customs) => setIndirect({ ...indirect, customs })} />
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={indirect.insuranceIncluded} onChange={(event) => setIndirect({ ...indirect, insuranceIncluded: event.target.checked })} />
                Bảo hiểm đã gồm
              </label>
              {indirect.insuranceIncluded ? null : <Num label="Bảo hiểm" value={indirect.insurance} onChange={(insurance) => setIndirect({ ...indirect, insurance })} />}
              <Num label="Dự phòng" value={indirect.contingency} onChange={(contingency) => setIndirect({ ...indirect, contingency })} />
              <Num label="Lợi nhuận" value={indirect.profit} onChange={(profit) => setIndirect({ ...indirect, profit })} />
              <Num label="VAT %" value={indirect.vatPercent} onChange={(vatPercent) => setIndirect({ ...indirect, vatPercent })} />
              <p className="text-sm text-slate-700">Trực tiếp {money(roll.direct)} · VAT {money(roll.vat)}</p>
              <p className="text-sm font-semibold text-slate-950">Tổng làm tròn {money(roll.grand)} đ</p>
            </section>
            </fieldset>
          </aside>
        </div>
      ) : <p className="text-sm text-slate-600">Chọn công trình rồi tạo báo giá. Nhóm và hạng mục thêm bớt được. Dòng việc có thông số, đơn vị, số lượng, đơn giá vật liệu và đơn giá nhân công.</p>}
    </div>
  );

  function edit(index: number, next: Partial<QuoteLine>) {
    setLines(lines.map((line, at) => at === index ? { ...line, ...next } : line));
  }
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-xs text-slate-500">{label}
      <input className="field text-sm" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Num({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="block text-xs text-slate-500">{label}
      <input className="field text-sm" inputMode="decimal" value={String(value)} onChange={(event) => onChange(Math.round(Number(event.target.value) || 0))} />
    </label>
  );
}
