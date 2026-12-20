"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { getJson, invalidate } from "@/lib/api/cache";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { PhotoCapture, PhotoReview, prepareImage } from "@/components/media/PhotoReview";
import { DeployForm, PackageBar, PeoplePicker, RejectQuote, sendSurvey, type Pack, type Staff } from "@/components/survey/package-ui";

type Focus =
  | { kind: "finding"; id: string }
  | { kind: "add"; areaId: string }
  | { kind: "area"; id: string }
  | { kind: "note" };


export function InspectionBoard({ id }: { id: string }) {
  const [pack, setPack] = useState<Pack | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [assignees, setAssignees] = useState<string[]>([]);
  const [approach, setApproach] = useState("");
  const [areaName, setAreaName] = useState("");
  const [focus, setFocus] = useState<Focus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load(force = false) {
    const detail = await getJson(`/api/surveys/${id}?scope=field`, force);
    const data = (detail.body || {}) as Pack & { message?: string };
    if (!detail.ok) throw new ApiError(data.message || "Không tải được gói.", detail.status);
    setPack(data);
    setApproach(data.survey.approach || "");
    setAssignees(data.assignees || []);
    if (data.viewer.manager) {
      void getJson("/api/surveys").then((list) => {
        const body = (list.body || {}) as { staff?: Staff[] };
        if (list.ok) setStaff(body.staff || []);
      });
    }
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
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thực hiện được.");
    } finally {
      invalidate("/api/surveys");
      await load(true).catch(() => undefined);
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!pack) return;
    setFocus((current) => {
      if (current?.kind === "finding" && pack.findings.some((finding) => finding.id === current.id)) return current;
      if (current?.kind === "add" && (pack.areas || []).some((area) => area.id === current.areaId)) return current;
      if (current?.kind === "area" && (pack.areas || []).some((area) => area.id === current.id)) return current;
      if (current?.kind === "note") return current;
      if (pack.findings[0]) return { kind: "finding", id: pack.findings[0].id };
      if (pack.areas?.[0]) return { kind: "add", areaId: pack.areas[0].id };
      return { kind: "note" };
    });
  }, [pack]);

  function pick(next: Focus) {
    setFocus(next);
    window.requestAnimationFrame(() => document.getElementById("survey-detail")?.scrollIntoView({ block: "nearest" }));
  }

  if (loading || !pack) {
    return loading ? <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang tải kiểm tra thực địa…</p> : <ErrorBanner message={error || "Không tải được gói."} />;
  }

  const open = pack.survey.status === "mo";
  const viewer = pack.viewer;
  const selectedFinding = focus?.kind === "finding" ? pack.findings.find((finding) => finding.id === focus.id) : undefined;

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <PackageBar survey={pack.survey} viewer={viewer} current="inspect" />
      <p className="text-sm text-slate-700">Người kiểm tra: {(pack.people || []).map((person) => person.full_name).filter(Boolean).join(", ") || "Chưa giao"}</p>
      {viewer.manager && open ? (
        <div className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <PeoplePicker staff={staff} selected={assignees} onToggle={(personId) => setAssignees((list) => list.includes(personId) ? list.filter((item) => item !== personId) : [...list, personId])} label="Kỹ sư được giao" />
          <button type="button" className="min-h-12 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white" disabled={busy} onClick={() => { if (!window.confirm("Lưu người kiểm tra?")) return; void run(() => sendSurvey(`/api/surveys/${id}`, { action: "assign", assignees }).then(() => undefined)); }}>Lưu người kiểm tra</button>
        </div>
      ) : null}

      <div className="grid items-start gap-3 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="max-h-[38vh] overflow-y-auto rounded-2xl bg-white p-2 ring-1 ring-slate-200 lg:sticky lg:top-4 lg:max-h-[calc(100vh-7rem)]">
          <p className="px-2 py-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Vấn đề</p>
          <ul className="list-rows space-y-2">
            {(pack.areas || []).map((area) => (
              <li key={area.id}>
                <button type="button" onClick={() => pick({ kind: "area", id: area.id })} className={`flex min-h-11 w-full items-center rounded-xl px-2 text-left text-sm font-bold ${focus?.kind === "area" && focus.id === area.id ? "bg-slate-900 text-white" : "text-slate-900"}`}>
                  {area.name}
                </button>
                <ul className="list-rows space-y-1 pl-2">
                  {pack.findings.filter((finding) => finding.areaId === area.id).map((finding) => {
                    const on = focus?.kind === "finding" && focus.id === finding.id;
                    return (
                      <li key={finding.id}>
                        <button type="button" onClick={() => pick({ kind: "finding", id: finding.id })} className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-2 text-left text-sm ${on ? "bg-amber-500 font-semibold text-slate-950" : "text-slate-800 hover:bg-slate-50"}`}>
                          <span className="truncate">{finding.title}</span>
                          <span className="shrink-0 text-xs">{finding.photos.length} ảnh</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {open ? (
                  <button type="button" onClick={() => pick({ kind: "add", areaId: area.id })} className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-amber-800">+ Thêm vấn đề</button>
                ) : null}
              </li>
            ))}
            {pack.findings.filter((finding) => !finding.areaId).map((finding) => (
              <li key={finding.id}>
                <button type="button" onClick={() => pick({ kind: "finding", id: finding.id })} className="flex min-h-11 w-full items-center rounded-xl px-2 text-left text-sm">{finding.title}</button>
              </li>
            ))}
          </ul>
          {open ? (
            <form
              className="mt-2 space-y-2 border-t border-slate-200 p-2"
              onSubmit={(event) => {
                event.preventDefault();
                void run(async () => {
                  const saved = (await sendSurvey(`/api/surveys/${id}`, { action: "area", name: areaName })) as { id?: string };
                  setAreaName("");
                  if (saved.id) setFocus({ kind: "add", areaId: saved.id });
                });
              }}
            >
              <input className="field" placeholder="Thêm khu vực" aria-label="Tên khu vực" value={areaName} onChange={(e) => setAreaName(e.target.value)} required />
              <button className="min-h-11 w-full rounded-xl bg-slate-900 text-sm font-semibold text-white" disabled={busy}>{busy ? "Đang lưu…" : "Thêm khu vực"}</button>
            </form>
          ) : null}
          <button type="button" onClick={() => pick({ kind: "note" })} className={`mt-1 flex min-h-11 w-full items-center rounded-xl px-2 text-left text-sm font-semibold ${focus?.kind === "note" ? "bg-slate-900 text-white" : "text-slate-800"}`}>Cách triển khai</button>
        </aside>
        <section id="survey-detail" className="min-w-0">
          {selectedFinding ? (
            <FindingCard surveyId={id} finding={selectedFinding} areas={pack.areas || []} open={open} busy={busy} onRun={run} />
          ) : null}
          {focus?.kind === "add" && open ? (
            <AddFinding surveyId={id} areaId={focus.areaId} areaName={(pack.areas || []).find((area) => area.id === focus.areaId)?.name || ""} busy={busy} onRun={run} />
          ) : null}
          {focus?.kind === "area" ? (
            <div className="space-y-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              <h3 className="font-semibold text-slate-900">{(pack.areas || []).find((area) => area.id === focus.id)?.name}</h3>
              {open && (pack.areas || []).some((area) => area.id === focus.id) ? (
                <>
                  <AreaRename id={id} area={(pack.areas || []).find((area) => area.id === focus.id)!} busy={busy} onRun={run} />
                  <button type="button" className="text-sm font-semibold text-rose-700" disabled={busy} onClick={() => { const area = (pack.areas || []).find((item) => item.id === focus.id); if (!area || !window.confirm(`Xóa khu vực ${area.name}? Vấn đề và ảnh trong khu vực cũng bị xóa.`)) return; void run(() => sendSurvey(`/api/surveys/${id}`, { action: "delete_area", areaId: area.id }).then(() => undefined)); }}>Xóa khu vực</button>
                </>
              ) : <p className="text-sm text-slate-600">Bấm một vấn đề trong khu vực để xem báo cáo.</p>}
            </div>
          ) : null}
          {focus?.kind === "note" ? (
            <label className="block space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              <span className="text-sm font-semibold text-slate-800">Cách thức triển khai chung</span>
              <textarea className="field min-h-28" value={approach} onChange={(e) => setApproach(e.target.value)} readOnly={!open} />
              {open ? <button type="button" className="min-h-12 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white" disabled={busy} onClick={() => { if (!window.confirm("Lưu cách triển khai?")) return; void run(() => sendSurvey(`/api/surveys/${id}`, { action: "note", approach }).then(() => undefined)); }}>{busy ? "Đang lưu…" : "Lưu cách triển khai"}</button> : null}
            </label>
          ) : null}
        </section>
      </div>
      {open ? (
        <div className="space-y-2">
          {inspectionGaps(approach, pack.areas || [], pack.findings, assignees.length, viewer.manager).length ? (
            <ul className="list-disc space-y-1 rounded-2xl bg-amber-50 px-8 py-3 text-sm text-slate-800">
              {inspectionGaps(approach, pack.areas || [], pack.findings, assignees.length, viewer.manager).map((gap) => <li key={gap}>{gap}</li>)}
            </ul>
          ) : (
            <p className="text-sm text-slate-700">Đủ khu vực, ảnh và cách triển khai. Có thể gửi cho quản lý.</p>
          )}
          <button type="button" className="min-h-12 rounded-2xl bg-amber-500 px-4 text-sm font-semibold text-slate-950" disabled={busy || inspectionGaps(approach, pack.areas || [], pack.findings, assignees.length, false).length > 0} aria-busy={busy} onClick={() => { if (!window.confirm("Gửi kiểm tra gói này?")) return; void run(async () => { await sendSurvey(`/api/surveys/${id}`, { action: "note", approach }); await sendSurvey(`/api/surveys/${id}`, { action: "submit" }); }); }}>{busy ? "Đang gửi…" : "Gửi kiểm tra"}</button>
        </div>
      ) : null}
      {viewer.manager && pack.survey.status === "da_gui" ? (
        <button type="button" className="min-h-12 rounded-2xl bg-amber-500 px-4 text-sm font-semibold text-slate-950" disabled={busy} aria-busy={busy} onClick={() => { if (!window.confirm("Chuyển gói này cho người báo giá?")) return; void run(() => sendSurvey(`/api/surveys/${id}`, { action: "forward" }).then(() => undefined)); }}>{busy ? "Đang chuyển…" : "Chuyển gói này cho người báo giá"}</button>
      ) : null}
      {viewer.manager && pack.survey.status === "da_bao_gia" ? (
        <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <p className="text-sm font-semibold text-slate-800">Triển khai công trình từ gói này</p>
          <DeployForm id={id} staff={staff} busy={busy} onRun={run} projectCode={pack.survey.projectCode} />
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
    <form className="flex items-center gap-2" onSubmit={(event) => { event.preventDefault(); if (!name.trim() || name.trim() === area.name || !window.confirm("Đổi tên khu vực này?")) return; void onRun(() => sendSurvey(`/api/surveys/${id}`, { action: "rename_area", areaId: area.id, name }).then(() => undefined)); }}>
      <input className="field min-h-11 w-40" aria-label={`Tên khu vực ${area.name}`} value={name} onChange={(e) => setName(e.target.value)} required />
      <button className="text-sm font-semibold text-slate-900" disabled={busy || name.trim() === area.name}>Lưu tên</button>
    </form>
  );
}

function AddFinding({
  surveyId,
  areaId,
  areaName,
  busy,
  onRun,
}: {
  surveyId: string;
  areaId: string;
  areaName: string;
  busy: boolean;
  onRun: (work: () => Promise<void>) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [method, setMethod] = useState("");
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  return (
    <form
      className="grid gap-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200"
      onSubmit={(event) => {
        event.preventDefault();
        const photoNote = note.trim() || title.trim();
        void onRun(async () => {
          if (files.length && !photoNote) throw new ApiError("Ảnh cần một ghi chú hoặc tên vấn đề.", 400);
          const saved = (await sendSurvey(`/api/surveys/${surveyId}`, {
            action: "finding",
            areaId,
            title,
            detail,
            method,
          })) as { id?: string };
          if (!saved.id) throw new ApiError("Không tạo được vấn đề.", 400);
          setTitle("");
          setDetail("");
          setMethod("");
          try {
            await uploadFindingPhotos(surveyId, saved.id, files, photoNote);
          } catch (err) {
            const message = err instanceof ApiError ? err.message : "Không lưu được ảnh.";
            throw new ApiError(`Vấn đề đã lưu. ${message} Gửi lại ảnh trên thẻ phía trên.`, 400);
          }
          setNote("");
          setFiles([]);
        });
      }}
    >
      <p className="text-sm font-semibold text-slate-800">Thêm vấn đề trong {areaName}</p>
      <label className="block space-y-1 text-sm text-slate-700">Tên vấn đề<input className="field" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ví dụ Nứt tường biên" required /></label>
      <label className="block space-y-1 text-sm text-slate-700">Mô tả ngắn<input className="field" value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="Nhìn thấy gì" /></label>
      <PhotoCapture
        note={note}
        onNote={setNote}
        busy={busy}
        staged={files}
        onFiles={(picked) => setFiles((current) => [...current, ...picked])}
      />
      <details className="text-sm text-slate-700">
        <summary className="cursor-pointer font-semibold">Cách xử lý, nếu đã có</summary>
        <textarea className="field mt-2 min-h-16" value={method} onChange={(event) => setMethod(event.target.value)} />
      </details>
      <button className="min-h-12 rounded-2xl bg-amber-500 text-sm font-semibold text-slate-950" disabled={busy} aria-busy={busy}>
        {busy ? "Đang gửi…" : files.length ? `Thêm vấn đề và ${files.length} ảnh` : "Thêm vấn đề"}
      </button>
    </form>
  );
}

async function uploadFindingPhotos(surveyId: string, findingId: string, files: File[], note: string) {
  if (!files.length) return;
  if (!note.trim()) throw new ApiError("Mỗi ảnh phải có ghi chú.", 400);
  for (const file of files) {
    const slim = await prepareImage(file);
    const body = new FormData();
    body.set("file", slim);
    body.set("note", note.trim());
    body.set("findingId", findingId);
    const response = await fetch(`/api/surveys/${surveyId}/photos`, { method: "POST", credentials: "include", body });
    const data = (await response.json().catch(() => ({}))) as { message?: string };
    if (!response.ok) throw new ApiError(data.message || "Không lưu được ảnh.", response.status);
  }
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
    <section className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {open ? (
            <input className="field" aria-label="Tên vấn đề" value={title} onChange={(e) => setTitle(e.target.value)} />
          ) : (
            <h3 className="font-semibold text-slate-900">{finding.title}</h3>
          )}
          {!open && finding.detail ? <p className="text-sm text-slate-700">{finding.detail}</p> : null}
          {!open && finding.method ? <p className="text-sm text-slate-600">Cách xử lý: {finding.method}</p> : null}
        </div>
        <p className="shrink-0 text-xs font-semibold text-slate-600">{finding.photos.length} ảnh</p>
        {open ? (
          <div className="flex shrink-0 items-center gap-3">
            <button type="button" className="text-sm font-semibold text-slate-900" disabled={busy} aria-busy={busy} onClick={() => { if (!title.trim() || !window.confirm("Lưu thay đổi vấn đề này?")) return; void onRun(() => sendSurvey(`/api/surveys/${surveyId}`, { action: "update_finding", findingId: finding.id, areaId, title, detail, method }).then(() => undefined)); }}>{busy ? "Đang lưu…" : "Lưu"}</button>
            <button type="button" className="text-sm font-semibold text-rose-700" disabled={busy} onClick={() => { if (!window.confirm("Xóa vấn đề này?")) return; void onRun(() => sendSurvey(`/api/surveys/${surveyId}`, { action: "delete_finding", findingId: finding.id }).then(() => undefined)); }}>Xóa</button>
          </div>
        ) : null}
      </div>
      <PhotoReview
        compact
        photos={finding.photos}
        onDelete={open ? (photoId) => { void onRun(() => sendSurvey(`/api/surveys/${surveyId}`, { action: "delete_photo", photoId }).then(() => undefined)); } : undefined}
      />
      {open ? (
        <PhotoCapture
          note={note}
          onNote={setNote}
          busy={busy}
          onFiles={(files) => onRun(async () => {
            await uploadFindingPhotos(surveyId, finding.id, files, note);
            setNote("");
          })}
        />
      ) : null}
      {open ? (
        <details className="text-sm text-slate-700">
          <summary className="cursor-pointer font-semibold">Mô tả, khu vực, cách xử lý</summary>
          <div className="mt-2 space-y-2">
            {areas.length > 1 ? (
              <label className="block space-y-1">Khu vực
                <select className="field" value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                  {areas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
                </select>
              </label>
            ) : null}
            <label className="block space-y-1">Mô tả<input className="field" value={detail} onChange={(e) => setDetail(e.target.value)} /></label>
            <label className="block space-y-1">Cách xử lý<textarea className="field min-h-16" value={method} onChange={(e) => setMethod(e.target.value)} /></label>
            <button type="button" className="min-h-12 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white" disabled={busy} aria-busy={busy} onClick={() => { if (!window.confirm("Lưu mô tả vấn đề này?")) return; void onRun(() => sendSurvey(`/api/surveys/${surveyId}`, { action: "update_finding", findingId: finding.id, areaId, title, detail, method }).then(() => undefined)); }}>{busy ? "Đang lưu…" : "Lưu mô tả"}</button>
          </div>
        </details>
      ) : null}
    </section>
  );
}
