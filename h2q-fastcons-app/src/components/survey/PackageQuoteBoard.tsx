"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { parseQuantity, quoteLineAmount } from "@/lib/construction/rules";
import { DeployForm, PackageBar, RejectQuote, sendSurvey, type Pack, type QuoteLine, type Staff } from "@/components/survey/package-ui";

const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });

function blankLine(): QuoteLine {
  return { code: "", description: "", unit: "", qty: "", rate: "", findingId: "" };
}

export function PackageQuoteBoard({ id }: { id: string }) {
  const [pack, setPack] = useState<Pack | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [lines, setLines] = useState<QuoteLine[]>([blankLine()]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const [detailRes, listRes] = await Promise.all([
      fetch(`/api/surveys/${id}`, { credentials: "include" }),
      fetch("/api/surveys", { credentials: "include" }),
    ]);
    const data = (await detailRes.json().catch(() => ({}))) as Pack & { message?: string };
    if (!detailRes.ok) throw new ApiError(data.message || "Không tải được báo giá của gói.", detailRes.status);
    const list = (await listRes.json().catch(() => ({}))) as { staff?: Staff[] };
    setPack(data);
    setNote(data.quote?.note || "");
    setLines(data.quote?.lines?.length
      ? data.quote.lines.map((line) => ({ code: line.code, description: line.description, unit: line.unit, qty: String(line.qty), rate: String(line.rate), findingId: line.findingId || "" }))
      : [blankLine()]);
    if (listRes.ok) setStaff(list.staff || []);
  }

  useEffect(() => {
    const t = window.setTimeout(() => {
      load().catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được báo giá của gói.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(t);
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

  function edit(index: number, patch: Partial<QuoteLine>) {
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  if (loading || !pack) {
    return loading ? <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang tải báo giá của gói…</p> : <ErrorBanner message={error || "Không tải được báo giá."} />;
  }

  const status = pack.survey.status;
  const quoting = status === "dang_bao_gia";
  const titles = new Map(pack.findings.map((finding) => [finding.id, finding.title]));
  const areaNames = new Map((pack.areas || []).map((area) => [area.id, area.name]));

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <PackageBar survey={pack.survey} viewer={pack.viewer} current="quote" />
      {!pack.viewer.canQuote ? (
        <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700">Đơn giá của gói này chỉ người được phân quyền báo giá mới xem. Kiểm tra thực địa vẫn mở ở thanh gói phía trên.</p>
      ) : null}
      {pack.viewer.canQuote ? (
        <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h3 className="text-sm font-semibold text-slate-800">Vấn đề đã kiểm tra của gói {pack.survey.code}</h3>
          {pack.findings.length === 0 ? <p className="text-sm text-slate-500">Gói chưa có vấn đề kiểm tra.</p> : null}
          {pack.findings.map((finding) => (
            <article key={finding.id} className="space-y-2 rounded-2xl bg-slate-50 px-3 py-2 text-sm text-slate-800">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{areaNames.get(finding.areaId) || "Chưa chia khu vực"}</p>
              <p className="font-semibold">{finding.title}</p>
              {finding.detail ? <p>{finding.detail}</p> : null}
              {finding.method ? <p>Cách xử lý: {finding.method}</p> : null}
              {finding.photos.length === 0 ? <p>Chưa có ảnh</p> : null}
              <ul className="grid gap-2 sm:grid-cols-2">
                {finding.photos.map((photo) => (
                  <li key={photo.id} className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
                    <img src={photo.url} alt={photo.note} className="h-32 w-full object-cover" />
                    <p className="px-2 py-1">{photo.note}</p>
                  </li>
                ))}
              </ul>
            </article>
          ))}
          {pack.survey.approach ? <p className="text-sm text-slate-700">Cách triển khai chung: {pack.survey.approach}</p> : null}
        </section>
      ) : null}
      {pack.viewer.canQuote && quoting ? (
        <form className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200" onSubmit={(event: FormEvent) => { event.preventDefault(); void run(() => sendSurvey(`/api/surveys/${id}`, { action: "quote", finish: false, note, lines }).then(() => undefined)); }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">Khung báo giá của gói</h3>
            <button type="button" className="text-sm font-semibold text-amber-700" disabled={busy} onClick={() => run(() => sendSurvey(`/api/surveys/${id}`, { action: "seed" }).then(() => undefined))}>Đưa vấn đề kiểm tra vào khung giá</button>
          </div>
          {lines.length === 0 ? <p className="text-sm text-slate-600">Chưa có dòng giá. Bấm Đưa vấn đề kiểm tra vào khung giá, hoặc Thêm hạng mục.</p> : null}
          {lines.map((line, index) => {
            const qty = parseQuantity(line.qty);
            const rate = line.rate.trim() ? parseQuantity(line.rate) : 0;
            const empty = !line.description.trim() && !line.qty.trim() && !line.rate.trim();
            const amount = Number.isFinite(qty) && Number.isFinite(rate) ? quoteLineAmount(qty, rate) : null;
            return (
              <div key={`${line.findingId}-${index}`} className="grid gap-2 rounded-2xl bg-slate-50 p-3 md:grid-cols-6">
                {line.findingId ? <p className="text-xs font-semibold text-slate-600 md:col-span-6">Từ kiểm tra: {[areaNames.get(pack.findings.find((finding) => finding.id === line.findingId)?.areaId || ""), titles.get(line.findingId)].filter(Boolean).join(" — ") || "Vấn đề của gói"}</p> : null}
                <label className="block space-y-1 text-sm text-slate-700">Mã<input className="field" value={line.code} onChange={(e) => edit(index, { code: e.target.value })} /></label>
                <label className="block space-y-1 text-sm text-slate-700 md:col-span-2">Hạng mục<input className="field" value={line.description} onChange={(e) => edit(index, { description: e.target.value })} /></label>
                <label className="block space-y-1 text-sm text-slate-700">Đơn vị<input className="field" value={line.unit} onChange={(e) => edit(index, { unit: e.target.value })} /></label>
                <label className="block space-y-1 text-sm text-slate-700">Khối lượng<input className="field" inputMode="decimal" value={line.qty} onChange={(e) => edit(index, { qty: e.target.value })} /></label>
                <label className="block space-y-1 text-sm text-slate-700">Đơn giá<input className="field" inputMode="decimal" value={line.rate} onChange={(e) => edit(index, { rate: e.target.value })} /></label>
                <div className="flex items-end justify-between gap-3 md:col-span-6">
                  <p className="text-sm font-semibold text-slate-900">{empty ? "Dòng trống sẽ không được lưu" : amount == null ? "Khối lượng hoặc đơn giá chưa đúng" : `Thành tiền ${money.format(amount)}`}</p>
                  <button type="button" className="text-sm font-semibold text-rose-700" onClick={() => setLines(lines.filter((_, i) => i !== index))}>Bỏ dòng</button>
                </div>
              </div>
            );
          })}
          <button type="button" className="text-sm font-semibold text-amber-700" onClick={() => setLines([...lines, blankLine()])}>Thêm hạng mục</button>
          <textarea className="field min-h-20" placeholder="Ghi chú báo giá" value={note} onChange={(e) => setNote(e.target.value)} />
          <p className="text-sm font-semibold text-slate-900">Tổng đang nhập {money.format(lines.reduce((sum, line) => {
            const qty = parseQuantity(line.qty);
            const rate = line.rate.trim() ? parseQuantity(line.rate) : 0;
            return Number.isFinite(qty) && Number.isFinite(rate) ? sum + quoteLineAmount(qty, rate) : sum;
          }, 0))}. Bấm Lưu khung giá để ghi số này.</p>
          <div className="flex flex-wrap gap-2">
            <button className="min-h-12 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white" disabled={busy}>Lưu khung giá</button>
            <button type="button" className="min-h-12 rounded-2xl bg-amber-500 px-4 text-sm font-semibold text-slate-950" disabled={busy} onClick={() => run(() => sendSurvey(`/api/surveys/${id}`, { action: "quote", finish: true, note, lines }).then(() => undefined))}>Chốt báo giá</button>
            <a className="inline-flex min-h-12 items-center rounded-2xl bg-white px-4 text-sm font-semibold text-slate-900 ring-1 ring-slate-300" href={`/api/surveys/${id}/sheet`}>Xuất Excel</a>
          </div>
        </form>
      ) : null}
      {pack.viewer.canQuote && (status === "mo" || status === "da_gui") ? (
        <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700">Khung giá mở sau khi quản lý bấm chuyển trên màn Kiểm tra thực địa của gói này.</p>
      ) : null}
      {pack.viewer.canQuote && (status === "da_bao_gia" || status === "trien_khai") && pack.quote ? (
        <section className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h3 className="text-sm font-semibold text-slate-800">Khung giá đã chốt, không sửa nữa</h3>
          <ul className="space-y-2 text-sm text-slate-800">
            {pack.quote.lines.map((line, index) => (
              <li key={`${line.findingId}-${index}`}>{[areaNames.get(pack.findings.find((finding) => finding.id === line.findingId)?.areaId || ""), line.description].filter(Boolean).join(" — ")} · {line.qty} {line.unit} · {money.format(line.amount)}</li>
            ))}
          </ul>
          <p className="text-sm font-semibold text-slate-900">Tổng {money.format(pack.quote.total || 0)}. <a className="font-semibold text-amber-700" href={`/api/surveys/${id}/sheet`}>Tải Excel</a></p>
        </section>
      ) : null}
      {pack.viewer.manager && status === "dang_bao_gia" ? (
        <RejectQuote id={id} busy={busy} onRun={run} label="Dừng báo giá" hint="Đang lập giá mà không làm nữa thì ghi lý do. Gói kết thúc, không triển khai." />
      ) : null}
      {pack.viewer.manager && status === "da_bao_gia" ? (
        <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <DeployForm id={id} staff={staff} busy={busy} onRun={run} />
          <RejectQuote id={id} busy={busy} onRun={run} />
        </div>
      ) : null}
    </div>
  );
}
