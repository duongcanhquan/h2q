"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { DeployForm, PackageBar, PeoplePicker, RejectQuote, sendSurvey, type Pack, type Staff } from "@/components/survey/package-ui";

export function InspectionBoard({ id }: { id: string }) {
  const [pack, setPack] = useState<Pack | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [assignees, setAssignees] = useState<string[]>([]);
  const [approach, setApproach] = useState("");
  const [areaName, setAreaName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const [detailRes, listRes] = await Promise.all([
      fetch(`/api/surveys/${id}`, { credentials: "include" }),
      fetch("/api/surveys", { credentials: "include" }),
    ]);
    const data = (await detailRes.json().catch(() => ({}))) as Pack & { message?: string };
    if (!detailRes.ok) throw new ApiError(data.message || "Không tải được gói.", detailRes.status);
    const list = (await listRes.json().catch(() => ({}))) as { staff?: Staff[] };
    setPack(data);
    setApproach(data.survey.approach || "");
    setAssignees(data.assignees || []);
    if (listRes.ok) setStaff(list.staff || []);
  }

  useEffect(() => {
    const t = window.setTimeout(() => {
      load().catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được gói.")).finally(() => setLoading(false));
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

  if (loading || !pack) {
    return loading ? <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang tải kiểm tra thực địa…</p> : <ErrorBanner message={error || "Không tải được gói."} />;
  }

  const open = pack.survey.status === "mo";
  const viewer = pack.viewer;

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <PackageBar survey={pack.survey} viewer={viewer} current="inspect" />
      <p className="text-sm text-slate-700">Người kiểm tra: {(pack.people || []).map((person) => person.full_name).filter(Boolean).join(", ") || "Chưa giao"}</p>
      {viewer.manager && open ? (
        <div className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <PeoplePicker staff={staff} selected={assignees} onToggle={(personId) => setAssignees((list) => list.includes(personId) ? list.filter((item) => item !== personId) : [...list, personId])} label="Kỹ sư được giao" />
          <button type="button" className="min-h-12 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white" disabled={busy} onClick={() => run(() => sendSurvey(`/api/surveys/${id}`, { action: "assign", assignees }).then(() => undefined))}>Lưu người kiểm tra</button>
        </div>
      ) : null}

      {open ? (
        <form
          className="flex flex-wrap items-end gap-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              await sendSurvey(`/api/surveys/${id}`, { action: "area", name: areaName });
              setAreaName("");
            });
          }}
        >
          <label className="min-w-0 flex-1 space-y-1 text-sm text-slate-700">Khu vực khảo sát<input className="field" placeholder="Ví dụ Tầng 1, Móng, Mái" value={areaName} onChange={(e) => setAreaName(e.target.value)} required /></label>
          <button className="min-h-12 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white" disabled={busy}>Thêm khu vực</button>
        </form>
      ) : null}

      {(pack.areas || []).map((area) => (
        <section key={area.id} className="space-y-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900">{area.name}</h3>
            {open ? (
              <div className="flex flex-wrap items-center gap-2">
                <AreaRename id={id} area={area} busy={busy} onRun={run} />
                <button type="button" className="text-sm font-semibold text-rose-700" disabled={busy} onClick={() => { if (!window.confirm(`Xóa khu vực ${area.name}? Vấn đề và ảnh trong khu vực cũng bị xóa.`)) return; void run(() => sendSurvey(`/api/surveys/${id}`, { action: "delete_area", areaId: area.id }).then(() => undefined)); }}>Xóa khu vực</button>
              </div>
            ) : null}
          </div>
          {pack.findings.some((finding) => finding.areaId === area.id) ? null : <p className="text-sm font-semibold text-rose-700">Khu vực này chưa có vấn đề.</p>}
          {pack.findings.filter((finding) => finding.areaId === area.id).map((finding) => (
            <FindingCard key={finding.id} surveyId={id} finding={finding} areas={pack.areas || []} open={open} busy={busy} onRun={run} />
          ))}
          {open ? (
            <form
              className="grid gap-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200"
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const data = new FormData(form);
                void run(async () => {
                  await sendSurvey(`/api/surveys/${id}`, {
                    action: "finding",
                    areaId: area.id,
                    title: String(data.get("title") || ""),
                    detail: String(data.get("detail") || ""),
                    method: String(data.get("method") || ""),
                  });
                  form.reset();
                });
              }}
            >
              <p className="text-sm font-semibold text-slate-800">Thêm vấn đề trong {area.name}</p>
              <label className="block space-y-1 text-sm text-slate-700">Tên vấn đề<input className="field" name="title" placeholder="Ví dụ Nứt tường biên" required /></label>
              <label className="block space-y-1 text-sm text-slate-700">Mô tả nhìn thấy<textarea className="field min-h-20" name="detail" /></label>
              <label className="block space-y-1 text-sm text-slate-700">Cách xử lý của kỹ sư<textarea className="field min-h-20" name="method" /></label>
              <button className="min-h-12 rounded-2xl bg-amber-500 text-sm font-semibold text-slate-950" disabled={busy}>Thêm vấn đề</button>
            </form>
          ) : null}
        </section>
      ))}

      {pack.findings.filter((finding) => !finding.areaId).map((finding) => (
        <FindingCard key={finding.id} surveyId={id} finding={finding} areas={pack.areas || []} open={open} busy={busy} onRun={run} />
      ))}

      <label className="block space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <span className="text-sm font-semibold text-slate-800">Cách thức triển khai chung</span>
        <textarea className="field min-h-28" value={approach} onChange={(e) => setApproach(e.target.value)} readOnly={!open} />
      </label>
      {open ? (
        <div className="space-y-2">
          {inspectionGaps(approach, pack.areas || [], pack.findings, assignees.length, viewer.manager).length ? (
            <ul className="list-disc space-y-1 rounded-2xl bg-amber-50 px-8 py-3 text-sm text-slate-800">
              {inspectionGaps(approach, pack.areas || [], pack.findings, assignees.length, viewer.manager).map((gap) => <li key={gap}>{gap}</li>)}
            </ul>
          ) : (
            <p className="text-sm text-slate-700">Đủ khu vực, ảnh và cách triển khai. Có thể gửi cho quản lý.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="min-h-12 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white" disabled={busy} onClick={() => run(() => sendSurvey(`/api/surveys/${id}`, { action: "note", approach }).then(() => undefined))}>Lưu cách triển khai</button>
            <button type="button" className="min-h-12 rounded-2xl bg-amber-500 px-4 text-sm font-semibold text-slate-950" disabled={busy || inspectionGaps(approach, pack.areas || [], pack.findings, assignees.length, false).length > 0} onClick={() => run(async () => { await sendSurvey(`/api/surveys/${id}`, { action: "note", approach }); await sendSurvey(`/api/surveys/${id}`, { action: "submit" }); })}>Gửi kiểm tra</button>
          </div>
        </div>
      ) : null}
      {viewer.manager && pack.survey.status === "da_gui" ? (
        <button type="button" className="min-h-12 rounded-2xl bg-amber-500 px-4 text-sm font-semibold text-slate-950" disabled={busy} onClick={() => run(() => sendSurvey(`/api/surveys/${id}`, { action: "forward" }).then(() => undefined))}>Chuyển gói này cho người báo giá</button>
      ) : null}
      {viewer.manager && pack.survey.status === "dang_bao_gia" ? (
        <RejectQuote id={id} busy={busy} onRun={run} label="Dừng báo giá" hint="Đang lập giá mà không làm nữa thì ghi lý do. Gói kết thúc, không triển khai." />
      ) : null}
      {viewer.manager && pack.survey.status === "da_bao_gia" ? (
        <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <p className="text-sm font-semibold text-slate-800">Khách quyết định báo giá</p>
          <DeployForm id={id} staff={staff} busy={busy} onRun={run} />
          <RejectQuote id={id} busy={busy} onRun={run} />
        </div>
      ) : null}
      {viewer.manager && (pack.survey.status === "mo" || pack.survey.status === "da_gui") ? (
        <button type="button" className="text-sm font-semibold text-rose-700" disabled={busy} onClick={() => { if (!window.confirm("Kết luận gói này không làm? Sau đó không gửi kiểm tra và không lập giá nữa.")) return; void run(() => sendSurvey(`/api/surveys/${id}`, { action: "decline" }).then(() => undefined)); }}>Kết luận không làm</button>
      ) : null}
    </div>
  );
}

function inspectionGaps(approach: string, areas: Pack["areas"], findings: Pack["findings"], assigneeCount: number, warnAssignee: boolean) {
  const gaps: string[] = [];
  if (warnAssignee && assigneeCount === 0) gaps.push("Chưa giao kỹ sư. Kỹ sư sẽ không thấy gói này.");
  if (!approach.trim()) gaps.push("Chưa ghi cách thức triển khai chung.");
  if (!areas.length) gaps.push("Chưa chia khu vực khảo sát.");
  if (!findings.length) gaps.push("Chưa có vấn đề.");
  for (const area of areas) {
    if (!findings.some((finding) => finding.areaId === area.id)) gaps.push(`Khu vực “${area.name}” chưa có vấn đề.`);
  }
  for (const finding of findings) {
    if (!finding.areaId) gaps.push(`“${finding.title}” chưa thuộc khu vực.`);
    if (!finding.photos.length) gaps.push(`“${finding.title}” chưa có ảnh.`);
  }
  return gaps;
}

function AreaRename({ id, area, busy, onRun }: { id: string; area: Pack["areas"][number]; busy: boolean; onRun: (work: () => Promise<void>) => Promise<void> }) {
  const [name, setName] = useState(area.name);
  return (
    <form className="flex items-center gap-2" onSubmit={(event) => { event.preventDefault(); void onRun(() => sendSurvey(`/api/surveys/${id}`, { action: "rename_area", areaId: area.id, name }).then(() => undefined)); }}>
      <input className="field min-h-10 w-40" aria-label={`Tên khu vực ${area.name}`} value={name} onChange={(e) => setName(e.target.value)} required />
      <button className="text-sm font-semibold text-slate-900" disabled={busy || name.trim() === area.name}>Lưu tên</button>
    </form>
  );
}

function FindingCard({
  surveyId,
  finding,
  areas,
  open,
  busy,
  onRun,
}: {
  surveyId: string;
  finding: Pack["findings"][number];
  areas: Pack["areas"];
  open: boolean;
  busy: boolean;
  onRun: (work: () => Promise<void>) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  const [title, setTitle] = useState(finding.title);
  const [detail, setDetail] = useState(finding.detail);
  const [method, setMethod] = useState(finding.method);
  const [areaId, setAreaId] = useState(finding.areaId);
  return (
    <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          {open ? (
            <>
              {areas.length > 1 ? (
                <label className="block space-y-1 text-sm text-slate-700">Khu vực
                  <select className="field" value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                    {areas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
                  </select>
                </label>
              ) : null}
              <label className="block space-y-1 text-sm text-slate-700">Tên vấn đề<input className="field" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
              <label className="block space-y-1 text-sm text-slate-700">Mô tả<input className="field" value={detail} onChange={(e) => setDetail(e.target.value)} /></label>
              <label className="block space-y-1 text-sm text-slate-700">Cách xử lý riêng<textarea className="field min-h-20" value={method} onChange={(e) => setMethod(e.target.value)} /></label>
              <button type="button" className="min-h-12 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white" disabled={busy} onClick={() => onRun(() => sendSurvey(`/api/surveys/${surveyId}`, { action: "update_finding", findingId: finding.id, areaId, title, detail, method }).then(() => undefined))}>Lưu vấn đề</button>
            </>
          ) : (
            <>
              <h3 className="font-semibold text-slate-900">{finding.title}</h3>
              {finding.detail ? <p className="text-sm text-slate-700">{finding.detail}</p> : null}
              {finding.method ? <p className="text-sm text-slate-600">Cách xử lý: {finding.method}</p> : null}
            </>
          )}
        </div>
        {open ? (
          <button type="button" className="text-sm font-semibold text-rose-700" disabled={busy} onClick={() => onRun(() => sendSurvey(`/api/surveys/${surveyId}`, { action: "delete_finding", findingId: finding.id }).then(() => undefined))}>Xóa vấn đề</button>
        ) : null}
      </div>
      <p className={`text-sm ${finding.photos.length ? "text-slate-600" : "font-semibold text-rose-700"}`}>{finding.photos.length ? `${finding.photos.length} ảnh` : "Chưa có ảnh"}</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {finding.photos.map((photo) => (
          <li key={photo.id} className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
            <img src={photo.url} alt={photo.note} className="h-40 w-full object-cover" />
            <div className="flex items-start justify-between gap-2 px-3 py-2">
              <p className="text-sm text-slate-800">{photo.note}</p>
              {open ? <button type="button" className="shrink-0 text-sm font-semibold text-rose-700" disabled={busy} onClick={() => onRun(() => sendSurvey(`/api/surveys/${surveyId}`, { action: "delete_photo", photoId: photo.id }).then(() => undefined))}>Xóa ảnh</button> : null}
            </div>
          </li>
        ))}
      </ul>
      {open ? (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const file = new FormData(form).get("file");
            void onRun(async () => {
              if (!(file instanceof File) || file.size <= 0) throw new ApiError("Chưa chọn ảnh.", 400);
              if (!note.trim()) throw new ApiError("Mỗi ảnh phải có ghi chú.", 400);
              const body = new FormData();
              body.set("file", file);
              body.set("note", note.trim());
              body.set("findingId", finding.id);
              const response = await fetch(`/api/surveys/${surveyId}/photos`, { method: "POST", credentials: "include", body });
              const data = (await response.json().catch(() => ({}))) as { message?: string };
              if (!response.ok) throw new ApiError(data.message || "Không lưu được ảnh.", response.status);
              setNote("");
              form.reset();
            });
          }}
        >
          <input className="field" name="file" type="file" accept="image/*" capture="environment" />
          <textarea className="field min-h-20" placeholder="Ghi chú cho ảnh của vấn đề này" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="min-h-12 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white" disabled={busy}>Thêm ảnh vào vấn đề</button>
        </form>
      ) : null}
    </section>
  );
}
