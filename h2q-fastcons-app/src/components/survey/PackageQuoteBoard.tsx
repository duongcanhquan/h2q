"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { getJson } from "@/lib/api/cache";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { parseQuantity, quoteLineAmount } from "@/lib/construction/rules";
import { deskIsDirty, findingCaption, linesForArea, quoteLineGaps, seedDeskLines, type DeskLine } from "@/lib/construction/boq-desk";
import { DeployForm, PackageBar, RejectQuote, sendSurvey, type Pack, type Staff } from "@/components/survey/package-ui";
import { SurveyRefPanel } from "@/components/survey/SurveyRefPanel";
import { askConfirm } from "@/components/ui/ConfirmHost";

const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });

function blankLine(): DeskLine {
  return { code: "", description: "", unit: "", qty: "", rate: "", findingId: "" };
}

function fromPack(pack: Pack): DeskLine[] {
  return pack.quote?.lines?.length
    ? pack.quote.lines.map((line) => ({
      code: line.code,
      description: line.description,
      unit: line.unit,
      qty: String(line.qty),
      rate: String(line.rate),
      findingId: line.findingId || "",
    }))
    : [blankLine()];
}

export function PackageQuoteBoard({ id }: { id: string }) {
  const [pack, setPack] = useState<Pack | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [lines, setLines] = useState<DeskLine[]>([blankLine()]);
  const [savedLines, setSavedLines] = useState<DeskLine[]>([blankLine()]);
  const [note, setNote] = useState("");
  const [savedNote, setSavedNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [focusFinding, setFocusFinding] = useState("");
  const [openDoc, setOpenDoc] = useState("");
  const [areaId, setAreaId] = useState("");
  const [pane, setPane] = useState<"boq" | "ref">("boq");

  async function load() {
    const detailRes = await getJson(`/api/surveys/${id}`, true);
    const data = (detailRes.body || {}) as Pack & { message?: string };
    if (!detailRes.ok) throw new ApiError(data.message || "Không tải được báo giá của gói.", detailRes.status);
    const next = fromPack(data);
    setPack(data);
    setNote(data.quote?.note || "");
    setSavedNote(data.quote?.note || "");
    setLines(next);
    setSavedLines(next);
    setOpenDoc((current) => current || data.documents?.[0]?.id || "");
    if (data.viewer.manager) {
      void getJson("/api/surveys").then((list) => {
        const body = (list.body || {}) as { staff?: Staff[] };
        if (list.ok) setStaff(body.staff || []);
      });
    }
  }

  useEffect(() => {
    load().catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được báo giá của gói.")).finally(() => setLoading(false));
  }, [id]);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thực hiện được.");
    } finally {
      setBusy(false);
    }
  }

  function edit(index: number, patch: Partial<DeskLine>) {
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  function openFinding(findingId: string) {
    setFocusFinding(findingId);
    setPane("ref");
  }

  const dirty = deskIsDirty(lines, savedLines, note, savedNote);
  const gaps = useMemo(() => quoteLineGaps(lines), [lines]);
  const shown = pack ? linesForArea(lines, pack.findings, areaId) : lines;
  const total = lines.reduce((sum, line) => {
    const qty = parseQuantity(line.qty);
    const rate = line.rate.trim() ? parseQuantity(line.rate) : 0;
    return Number.isFinite(qty) && Number.isFinite(rate) ? sum + quoteLineAmount(qty, rate) : sum;
  }, 0);

  async function saveQuote(finish: boolean) {
    await sendSurvey(`/api/surveys/${id}`, { action: "quote", finish, note, lines });
  }

  async function exportSheet() {
    if (dirty) {
      if (!(await askConfirm("Số đang gõ chưa lưu. Lưu rồi mới xuất Excel?"))) return;
      setBusy(true);
      setError("");
      try {
        await saveQuote(false);
        await load();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Không lưu được khung giá.");
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    const link = document.createElement("a");
    link.href = `/api/surveys/${id}/sheet`;
    link.click();
  }

  if (loading || !pack) {
    return loading ? <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang tải báo giá của gói…</p> : <ErrorBanner message={error || "Không tải được báo giá."} />;
  }

  const status = pack.survey.status;
  const quoting = status === "dang_bao_gia";
  const finding = pack.findings.find((item) => item.id === focusFinding) || null;
  const areaNames = new Map((pack.areas || []).map((area) => [area.id, area.name]));
  const showPanel = pane === "ref" || Boolean(focusFinding);
  const panelClass = pane === "ref" ? "" : "hidden lg:block";

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <PackageBar survey={pack.survey} viewer={pack.viewer} current="quote" />
      {!pack.viewer.canQuote ? (
        <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700">Đơn giá của gói này chỉ người được phân quyền báo giá mới xem. Kiểm tra thực địa vẫn mở ở thanh gói phía trên.</p>
      ) : null}
      {pack.viewer.canQuote ? (
        <>
          <div className="flex gap-2 lg:hidden">
            <button type="button" className={`btn min-h-12 flex-1 ${pane === "boq" ? "btn-primary" : "btn-secondary"}`} onClick={() => setPane("boq")}>BOQ</button>
            <button type="button" className={`btn min-h-12 flex-1 ${pane === "ref" ? "btn-primary" : "btn-secondary"}`} onClick={() => setPane("ref")}>Ảnh & tài liệu</button>
          </div>
          <div className={`grid items-start gap-4 ${showPanel ? "lg:grid-cols-[minmax(0,1fr)_22rem]" : ""}`}>
            <div className={`space-y-4 ${pane === "ref" ? "hidden lg:block" : ""}`}>
              {quoting ? (
                <form className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200" onSubmit={async (event: FormEvent) => { event.preventDefault(); if (!(await askConfirm("Lưu khung giá này?"))) return; void run(() => saveQuote(false).then(() => undefined)); }}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="section-title">Bảng BOQ báo giá</h3>
                      <p className="text-sm text-slate-600">{lines.filter((line) => line.description.trim()).length} dòng{gaps.length ? ` · ${gaps.length} chỗ còn thiếu` : ""}{dirty ? " · Chưa lưu" : " · Đã lưu"}</p>
                    </div>
                    <div className="phone-actions flex flex-wrap gap-2">
                      <button type="button" className="btn btn-secondary text-sm" disabled={busy} onClick={async () => { if (!(await askConfirm("Thêm các vấn đề chưa có vào bảng? Dòng đang gõ vẫn giữ."))) return; setLines(seedDeskLines(pack.findings, lines)); }}>Lấy từ khảo sát</button>
                      <button type="button" className="btn btn-secondary text-sm" onClick={() => setLines([...lines, blankLine()])}>Thêm dòng</button>
                      <button type="button" className="btn btn-secondary text-sm hidden lg:inline-flex" onClick={() => setPane("ref")}>Ảnh & tài liệu</button>
                    </div>
                  </div>
                  <div className="phone-chips flex flex-wrap gap-2">
                    <button type="button" className={`min-h-11 rounded-full px-3 text-sm font-semibold ${areaId ? "bg-white ring-1 ring-slate-200" : "bg-slate-900 text-white"}`} onClick={() => setAreaId("")}>Tất cả</button>
                    {(pack.areas || []).map((area) => (
                      <button key={area.id} type="button" className={`min-h-11 rounded-full px-3 text-sm font-semibold ${areaId === area.id ? "bg-slate-900 text-white" : "bg-white ring-1 ring-slate-200"}`} onClick={() => setAreaId(area.id)}>{area.name}</button>
                    ))}
                  </div>
                  {gaps.length ? <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-slate-800">{gaps.slice(0, 3).join(". ")}{gaps.length > 3 ? "…" : ""}</p> : null}
                  <div className="phone-table overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-2 py-2">Mã</th>
                          <th className="px-2 py-2">Hạng mục</th>
                          <th className="px-2 py-2">ĐVT</th>
                          <th className="px-2 py-2">KL</th>
                          <th className="px-2 py-2">Đơn giá</th>
                          <th className="px-2 py-2 text-right">Thành tiền</th>
                          <th className="px-2 py-2"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {shown.map((line) => {
                          const index = lines.indexOf(line);
                          const qty = parseQuantity(line.qty);
                          const rate = line.rate.trim() ? parseQuantity(line.rate) : 0;
                          const amount = Number.isFinite(qty) && Number.isFinite(rate) ? quoteLineAmount(qty, rate) : null;
                          const linked = pack.findings.find((item) => item.id === line.findingId);
                          return (
                            <tr key={`${line.findingId}-${index}`} className={`border-b border-slate-100 align-top ${focusFinding && line.findingId === focusFinding ? "bg-amber-50" : ""}`}>
                              <td className="px-2 py-2" data-label="Mã"><input className="field text-sm" value={line.code} onChange={(e) => edit(index, { code: e.target.value })} /></td>
                              <td className="px-2 py-2" data-label="Hạng mục">
                                <textarea className="field min-h-16 text-sm" value={line.description} onChange={(e) => edit(index, { description: e.target.value })} />
                                {linked ? (
                                  <button type="button" className="btn btn-secondary mt-1 min-h-12 w-full text-left text-sm" onClick={() => openFinding(linked.id)}>
                                    {findingCaption(areaNames.get(linked.areaId) || "", linked.title, linked.photos.length)}
                                  </button>
                                ) : <p className="mt-1 text-xs text-slate-500">Chưa gắn vấn đề khảo sát</p>}
                              </td>
                              <td className="px-2 py-2" data-label="ĐVT"><input className="field text-sm" value={line.unit} onChange={(e) => edit(index, { unit: e.target.value })} /></td>
                              <td className="px-2 py-2" data-label="KL"><input className="field text-sm" inputMode="decimal" value={line.qty} onChange={(e) => edit(index, { qty: e.target.value })} /></td>
                              <td className="px-2 py-2" data-label="Đơn giá"><input className="field text-sm" inputMode="decimal" value={line.rate} onChange={(e) => edit(index, { rate: e.target.value })} /></td>
                              <td className="px-2 py-2 text-right font-semibold" data-label="Thành tiền">{amount == null ? "—" : money.format(amount)}</td>
                              <td className="px-2 py-2" data-label="">
                                <span className="phone-actions flex flex-wrap gap-2">
                                  <button type="button" className="btn btn-secondary min-h-12" onClick={() => setLines([...lines.slice(0, index + 1), { ...line, code: "", rate: "", findingId: line.findingId }, ...lines.slice(index + 1)])}>Tách</button>
                                  <button type="button" className="btn btn-secondary min-h-12" onClick={() => setLines(lines.filter((_, i) => i !== index))}>Bỏ</button>
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {shown.length === 0 ? <p className="text-sm text-slate-600">Khu vực này chưa có dòng. Bấm Tất cả hoặc Lấy từ khảo sát.</p> : null}
                  <textarea className="field min-h-20" placeholder="Ghi chú báo giá" value={note} onChange={(e) => setNote(e.target.value)} />
                  <p className="text-sm font-semibold text-slate-900">Tổng đang nhập {money.format(total)}. {dirty ? "Bấm Lưu để ghi số này." : "Số trên bảng đã lưu."}</p>
                  <div className="phone-actions flex flex-wrap gap-2">
                    <button className="btn btn-primary min-h-12" disabled={busy}>Lưu</button>
                    <button type="button" className="btn btn-primary min-h-12" disabled={busy} onClick={async () => { if (!(await askConfirm("Chốt báo giá? Sau đó không sửa nữa."))) return; void run(() => saveQuote(true).then(() => undefined)); }}>Chốt</button>
                    <button type="button" className="btn btn-secondary min-h-12" disabled={busy} onClick={() => void exportSheet()}>Excel</button>
                    <button type="button" className="btn btn-secondary text-sm lg:hidden" onClick={() => setPane("ref")}>Xem ảnh & tài liệu</button>
                  </div>
                </form>
              ) : null}
              {status === "mo" || status === "da_gui" ? (
                <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700">Khung giá mở sau khi quản lý bấm chuyển trên màn Kiểm tra thực địa của gói này.</p>
              ) : null}
              {(status === "da_bao_gia" || status === "trien_khai") && pack.quote ? (
                <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                  <h3 className="section-title">BOQ đã chốt, không sửa nữa</h3>
                  <div className="phone-table overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="px-2 py-2">Hạng mục</th>
                          <th className="px-2 py-2">KL</th>
                          <th className="px-2 py-2 text-right">Thành tiền</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pack.quote.lines.map((line, index) => {
                          const linked = pack.findings.find((item) => item.id === line.findingId);
                          return (
                            <tr key={`${line.findingId}-${index}`} className="border-b border-slate-100">
                              <td className="px-2 py-2" data-label="Hạng mục">
                                <p className="font-semibold">{line.description}</p>
                                {linked ? (
                                  <button type="button" className="btn btn-secondary mt-1 min-h-12 w-full text-left text-sm" onClick={() => openFinding(linked.id)}>
                                    {findingCaption(areaNames.get(linked.areaId) || "", linked.title, linked.photos.length)}
                                  </button>
                                ) : null}
                              </td>
                              <td className="px-2 py-2" data-label="KL">{line.qty} {line.unit}</td>
                              <td className="px-2 py-2 text-right" data-label="Thành tiền">{money.format(line.amount)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">Tổng {money.format(pack.quote.total || 0)}. <a className="font-semibold text-amber-700" href={`/api/surveys/${id}/sheet`}>Tải Excel</a></p>
                </section>
              ) : null}
            </div>
            {showPanel ? (
              <div className={panelClass}>
                <SurveyRefPanel
                  finding={finding}
                  areas={pack.areas || []}
                  documents={pack.documents || []}
                  approach={pack.survey.approach}
                  openDoc={openDoc}
                  onOpenDoc={setOpenDoc}
                  onClose={() => { setFocusFinding(""); setPane("boq"); }}
                />
              </div>
            ) : (
              <p className="hidden text-sm text-slate-500 lg:block">Bấm tên vấn đề dưới hạng mục để mở ảnh, ghi chú và tài liệu bên phải.</p>
            )}
          </div>
        </>
      ) : null}
      {pack.viewer.canQuote && pack.viewer.manager && status === "dang_bao_gia" ? (
        <RejectQuote id={id} busy={busy} onRun={run} label="Dừng báo giá" hint="Đang lập giá mà không làm nữa thì ghi lý do. Gói kết thúc, không triển khai." />
      ) : null}
      {pack.viewer.manager && status === "da_bao_gia" ? (
        <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <DeployForm id={id} staff={staff} busy={busy} onRun={run} projectCode={pack.survey.projectCode} />
          <RejectQuote id={id} busy={busy} onRun={run} />
        </div>
      ) : null}
    </div>
  );
}
