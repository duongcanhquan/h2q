"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Loader2, MapPin } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { PhotoCapture, type PhotoItem } from "@/components/report/PhotoCapture";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useH2qSettings } from "@/hooks/useH2qSettings";
import { useProjectWbs } from "@/hooks/useProjectWbs";
import { submitMeasurement, submitSiteDiary, uploadSitePhoto } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { parseQuantity } from "@/lib/construction/rules";
import { localDateInput } from "@/lib/date/local";
import { evaluateGeofence } from "@/lib/geo/geofence";

type Mode = "chua" | "dang" | "xong";

type Job = {
  id: string;
  code: string;
  subject: string;
  plannedStart: string | null;
  plannedEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  delayReason: string;
  recoveryNote: string;
  savedDelay: string;
  savedRecovery: string;
  mode: Mode;
  savedMode: Mode;
  note: string;
  qty: string;
  accept: boolean;
  boqId: string;
  photos: string[];
};

type Opening = {
  phase?: { label?: string };
  requirement?: string;
  proposal?: string;
  caution?: string;
  heads?: { id: string; title: string; detail?: string }[];
  survey?: { id: string; code: string } | null;
  photos?: { id: string; title: string; file_url: string }[];
};

type Worker = { id: string; full_name: string; role_title?: string | null };

const WEATHER = ["Nắng", "Mưa", "Mưa nhỏ", "Âm u"];
const CONDITION = ["Tốt", "Trung bình", "Kém"];

function modeOf(start: string | null, end: string | null): Mode {
  if (end) return "xong";
  if (start) return "dang";
  return "chua";
}

function modeLabel(mode: Mode) {
  if (mode === "xong") return "Đã xong";
  if (mode === "dang") return "Đang làm";
  return "Cần làm";
}

export function SiteDay({ projectId }: { projectId: string }) {
  const { tasks, projectName, geofence, reload: reloadWbs } = useProjectWbs(projectId);
  const { settings } = useH2qSettings();
  const { fix, loading: gpsLoading, error: gpsError, capture } = useGeolocation();
  const [date, setDate] = useState(() => localDateInput());
  const [jobs, setJobs] = useState<Job[]>([]);
  const [opening, setOpening] = useState<Opening | null>(null);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [present, setPresent] = useState<Record<string, boolean>>({});
  const [savedPresent, setSavedPresent] = useState<Record<string, boolean>>({});
  const [weather, setWeather] = useState("Nắng");
  const [siteCondition, setSiteCondition] = useState("Tốt");
  const [safety, setSafety] = useState("Tốt");
  const [dayNote, setDayNote] = useState("");
  const [incident, setIncident] = useState("");
  const [instruction, setInstruction] = useState("");
  const [remedy, setRemedy] = useState("");
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [newJob, setNewJob] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fence = useMemo(
    () => evaluateGeofence(settings.geofence_enforcement, fix?.lat, fix?.lng, geofence),
    [settings.geofence_enforcement, fix?.lat, fix?.lng, geofence],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => capture(), 0);
    return () => window.clearTimeout(timer);
  }, [capture]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load(date);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, date]);

  async function load(day: string) {
    setLoading(true);
    setError("");
    try {
      const [scheduleRes, openingRes, diaryRes, attendanceRes] = await Promise.all([
        fetch(`/api/projects/${encodeURIComponent(projectId)}/schedule`, { credentials: "include" }),
        fetch(`/api/projects/${encodeURIComponent(projectId)}/opening`, { credentials: "include" }),
        fetch(`/api/diaries?project=${encodeURIComponent(projectId)}&date=${day}`, { credentials: "include" }),
        fetch(`/api/attendance?project=${encodeURIComponent(projectId)}&month=${day.slice(0, 7)}`, { credentials: "include" }),
      ]);
      const schedule = (await scheduleRes.json().catch(() => ({}))) as { message?: string; tasks?: Record<string, string | null>[] };
      const opened = (await openingRes.json().catch(() => ({}))) as Opening & { message?: string };
      const diary = (await diaryRes.json().catch(() => ({}))) as { message?: string; rows?: Record<string, unknown>[] };
      const attendance = (await attendanceRes.json().catch(() => ({}))) as {
        message?: string;
        workers?: Worker[];
        rows?: { worker_id: string; work_date: string; status: string }[];
      };
      if (!scheduleRes.ok) throw new ApiError(schedule.message || "Không tải được việc của công trình.", scheduleRes.status);
      if (openingRes.ok) setOpening(opened);
      const notes = new Map<string, { note: string; qty: string; photos: string[] }>();
      let dayRow: Record<string, unknown> | undefined;
      for (const row of diary.rows || []) {
        const taskId = String(row.task_id || "");
        if (!taskId) {
          dayRow = row;
          continue;
        }
        notes.set(taskId, {
          note: String(row.work_note || ""),
          qty: row.quantity == null ? "" : String(row.quantity),
          photos: Array.isArray(row.image_urls) ? row.image_urls.map(String) : [],
        });
      }
      if (dayRow) {
        setWeather(String(dayRow.weather || "Nắng"));
        setSiteCondition(String(dayRow.site_condition || "Tốt"));
        setSafety(String(dayRow.safety_status || "Tốt"));
        setDayNote(String(dayRow.work_note || ""));
        setIncident(String(dayRow.incident_note || ""));
        setInstruction(String(dayRow.instruction_note || ""));
        setRemedy(String(dayRow.remedy_note || ""));
      }
      const listed = (schedule.tasks || []).map((task) => {
          const id = String(task.id);
          const mode = modeOf(task.actualStart, task.actualEnd);
          const prior = notes.get(id);
          return {
            id,
            code: String(task.code || ""),
            subject: String(task.subject || ""),
            plannedStart: task.plannedStart,
            plannedEnd: task.plannedEnd,
            actualStart: task.actualStart,
            actualEnd: task.actualEnd,
            delayReason: String(task.delayReason || ""),
            recoveryNote: String(task.recoveryNote || ""),
            savedDelay: String(task.delayReason || ""),
            savedRecovery: String(task.recoveryNote || ""),
            mode,
            savedMode: mode,
            note: prior?.note || "",
            qty: prior?.qty || "",
            accept: false,
            boqId: "",
            photos: prior?.photos || [],
          };
        });
      const named = new Set(listed.map((job) => job.subject.trim().toLowerCase()));
      for (const head of opened.heads || []) {
        const title = head.title.trim();
        if (!title || named.has(title.toLowerCase())) continue;
        listed.push({
          id: `head:${head.id}`,
          code: head.detail ? `Đầu mục · ${head.detail}` : "Đầu mục",
          subject: title,
          plannedStart: null,
          plannedEnd: null,
          actualStart: null,
          actualEnd: null,
          delayReason: "",
          recoveryNote: "",
          savedDelay: "",
          savedRecovery: "",
          mode: "chua",
          savedMode: "chua",
          note: "",
          qty: "",
          accept: false,
          boqId: "",
          photos: [],
        });
      }
      setJobs(listed);
      const people = attendance.workers || [];
      setWorkers(people);
      const on: Record<string, boolean> = {};
      for (const row of attendance.rows || []) {
        if (row.work_date === day && row.status !== "Vắng") on[row.worker_id] = true;
      }
      setPresent(on);
      setSavedPresent(on);
      if (window.location.hash === "#cham-cong") {
        document.getElementById("cham-cong")?.scrollIntoView();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không tải được ngày công trường.");
    } finally {
      setLoading(false);
    }
  }

  function patchJob(id: string, next: Partial<Job>) {
    setJobs((rows) => rows.map((row) => (row.id === id ? { ...row, ...next } : row)));
  }

  async function addJob(event: FormEvent) {
    event.preventDefault();
    const subject = newJob.trim();
    if (!subject) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/catalog`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "task", code: `NV-${date.slice(8)}-${jobs.length + 1}`, subject }),
      });
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new ApiError(body.message || "Không thêm được hạng mục.", response.status);
      setNewJob("");
      await reloadWbs();
      await load(date);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thêm được hạng mục.");
    } finally {
      setSaving(false);
    }
  }

  async function onSave() {
    setSaving(true);
    setError("");
    setNotice("");
    const problems: string[] = [];
    const dayPhotos = photos.map((item) => item.remoteUrl).filter((url): url is string => Boolean(url));
    if (photos.some((item) => item.uploading)) {
      setError("Đang lưu ảnh. Đợi xong rồi lưu ngày.");
      setSaving(false);
      return;
    }
    if (settings.gps_required && (fix?.lat == null || fix?.lng == null)) {
      setError("GPS bắt buộc. Bấm Lấy GPS.");
      setSaving(false);
      return;
    }
    if (fence.action === "block") {
      setError(`${fence.message} Không lưu được.`);
      setSaving(false);
      return;
    }

    const taskIds = new Map<string, string>();
    for (const job of jobs) {
      let taskId = job.id;
      if (taskId.startsWith("head:")) {
        if (job.mode === "chua" && !job.note.trim() && !job.qty.trim()) continue;
        const created = await fetch(`/api/projects/${encodeURIComponent(projectId)}/catalog`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "task", code: `HM-${taskId.slice(5, 9).toUpperCase()}`, subject: job.subject }),
        });
        const createdBody = (await created.json().catch(() => ({}))) as { message?: string; id?: string };
        if (!created.ok || !createdBody.id) {
          problems.push(createdBody.message || `Không mở được việc ${job.subject}.`);
          continue;
        }
        taskId = createdBody.id;
      }
      taskIds.set(job.id, taskId);
      if (job.mode === job.savedMode && job.delayReason === job.savedDelay && job.recoveryNote === job.savedRecovery) continue;
      const late = Boolean(job.plannedEnd && job.plannedEnd < date && job.mode !== "xong");
      if (late && !job.delayReason.trim()) {
        problems.push(`${job.subject} đang trễ, cần lý do.`);
        continue;
      }
      const actualStart = job.mode === "chua" ? null : job.actualStart || date;
      const actualEnd = job.mode === "xong" ? (job.savedMode === "xong" ? job.actualEnd || date : date) : null;
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/schedule`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId,
          plannedStart: job.plannedStart,
          plannedEnd: job.plannedEnd,
          actualStart,
          actualEnd,
          delayReason: job.delayReason,
          recoveryNote: job.recoveryNote,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) problems.push(body.message || `Không cập nhật được ${job.subject}.`);
    }

    try {
      await submitSiteDiary({
        project: projectId,
        date,
        weather,
        site_condition: siteCondition,
        safety_status: safety,
        work_note: dayNote,
        incident_note: incident,
        instruction_note: instruction,
        remedy_note: remedy,
        image_urls: dayPhotos,
        gps_lat: fix?.lat,
        gps_lng: fix?.lng,
        gps_accuracy: fix?.accuracy,
        lines: [{}],
      });
    } catch (err) {
      problems.push(err instanceof ApiError ? err.message : "Không lưu được báo cáo ngày.");
    }

    for (const job of jobs) {
      const taskId = taskIds.get(job.id) || job.id;
      if (taskId.startsWith("head:")) continue;
      const qty = parseQuantity(job.qty);
      const lines = tasks.find((task) => task.name === job.id)?.boq_items || [];
      const boqId = job.boqId || (lines.length === 1 ? lines[0].name : "");
      const hasLine = job.note.trim() || job.photos.length || Number.isFinite(qty);
      if (!hasLine) continue;
      try {
        await submitSiteDiary({
          project: projectId,
          date,
          weather,
          site_condition: siteCondition,
          safety_status: safety,
          work_note: job.note || modeLabel(job.mode),
          image_urls: job.photos,
          gps_lat: fix?.lat,
          gps_lng: fix?.lng,
          gps_accuracy: fix?.accuracy,
          lines: [{ task: taskId, description: job.note || modeLabel(job.mode), quantity: Number.isFinite(qty) ? qty : undefined }],
        });
      } catch (err) {
        problems.push(err instanceof ApiError ? err.message : `Không lưu ghi chú ${job.subject}.`);
      }
      if (!Number.isFinite(qty) || qty === 0) continue;
      try {
        await submitMeasurement({
          project: projectId,
          task: taskId,
          boq_item: boqId || undefined,
          quantity: qty,
          entry_kind: job.accept ? "nghiem_thu" : "thuc_hien",
          description: job.note || job.subject,
          date,
          image_urls: [...job.photos, ...dayPhotos],
          gps_lat: fix?.lat,
          gps_lng: fix?.lng,
          gps_accuracy: fix?.accuracy,
          client_request_id: `ngay-${projectId}-${job.id}-${date}-${qty}-${job.accept ? "nt" : "th"}`,
        });
      } catch (err) {
        problems.push(err instanceof ApiError ? err.message : `Không gửi số của ${job.subject}.`);
      }
    }

    for (const worker of workers) {
      const on = Boolean(present[worker.id]);
      if (on === Boolean(savedPresent[worker.id])) continue;
      const response = await fetch("/api/attendance", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_code: projectId,
          worker_id: worker.id,
          work_date: date,
          status: on ? "Có mặt" : "Vắng",
          start_time: "07:30",
          end_time: "17:00",
          note: "Ngày công trường",
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) problems.push(body.message || `Không chấm được ${worker.full_name}.`);
    }

    if (problems.length) setError(problems.join(" "));
    else setNotice(jobs.some((job) => { const qty = parseQuantity(job.qty); return Number.isFinite(qty) && qty !== 0; }) ? "Đã lưu ngày. Số đã gõ chờ Xác nhận số." : "Đã lưu ngày.");
    await load(date);
    setSaving(false);
  }

  const counts = {
    xong: jobs.filter((job) => job.mode === "xong").length,
    dang: jobs.filter((job) => job.mode === "dang").length,
    chua: jobs.filter((job) => job.mode === "chua").length,
  };
  const ordered = [...jobs].sort((a, b) => Number(a.mode === "xong") - Number(b.mode === "xong"));

  if (loading && jobs.length === 0) {
    return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở ngày công trường…</p>;
  }

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      {notice ? <p className="rounded-2xl bg-[#FFF7ED] px-4 py-3 text-sm text-[#9A3412]">{notice}</p> : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950">{projectName}</h2>
          <p className="text-sm text-slate-600">
            Đã xong {counts.xong} · Đang làm {counts.dang} · Cần làm {counts.chua}
            {opening?.phase?.label ? ` · ${opening.phase.label}` : ""}
          </p>
          <p className="text-xs text-slate-500">Gõ khối lượng thì số chờ xác nhận. Tích Nghiệm thu nếu số đó được đưa đi thanh toán.</p>
        </div>
        <button type="button" className="btn btn-primary" disabled={saving} onClick={() => void onSave()}>
          {saving ? "Đang lưu…" : "Lưu ngày"}
        </button>
      </div>

      <div className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 md:grid-cols-4">
        <label className="text-xs text-slate-500">Ngày
          <input className="field" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <label className="text-xs text-slate-500">Thời tiết
          <select className="field" value={weather} onChange={(event) => setWeather(event.target.value)}>
            {WEATHER.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="text-xs text-slate-500">Hiện trường
          <select className="field" value={siteCondition} onChange={(event) => setSiteCondition(event.target.value)}>
            {CONDITION.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="text-xs text-slate-500">An toàn
          <select className="field" value={safety} onChange={(event) => setSafety(event.target.value)}>
            {CONDITION.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(18rem,0.7fr)]">
        <section className="space-y-3">
          {ordered.map((job) => {
            const late = Boolean(job.plannedEnd && job.plannedEnd < date && job.mode !== "xong");
            const lines = tasks.find((task) => task.name === job.id)?.boq_items || [];
            return (
              <article key={job.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-950">{job.subject}</p>
                    <p className="text-sm text-slate-500">{job.code}{job.plannedEnd ? ` · hạn ${job.plannedEnd}` : ""}{late ? " · trễ" : ""}</p>
                  </div>
                  <div className="flex gap-1" role="group" aria-label={`Trạng thái ${job.subject}`}>
                    {(["chua", "dang", "xong"] as Mode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${job.mode === mode ? "bg-[#EA580C] text-[#111111]" : "bg-slate-50 text-slate-700 ring-1 ring-slate-200"}`}
                        onClick={() => patchJob(job.id, { mode })}
                      >
                        {modeLabel(mode)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-3 grid gap-2 md:grid-cols-[minmax(0,1.4fr)_8rem_auto]">
                  <input className="field" placeholder="Hôm nay đã làm gì, vướng gì" value={job.note} onChange={(event) => patchJob(job.id, { note: event.target.value })} />
                  <input className="field" inputMode="decimal" placeholder="Khối lượng" value={job.qty} onChange={(event) => patchJob(job.id, { qty: event.target.value })} />
                  <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" className="size-4" checked={job.accept} onChange={(event) => patchJob(job.id, { accept: event.target.checked })} />
                    Nghiệm thu
                  </label>
                </div>
                {lines.length > 1 ? (
                  <select className="field mt-2" value={job.boqId} onChange={(event) => patchJob(job.id, { boqId: event.target.value })}>
                    <option value="">Dòng định mức, nếu có số</option>
                    {lines.map((line) => <option key={line.name} value={line.name}>{line.code} · {line.description}</option>)}
                  </select>
                ) : null}
                {late ? (
                  <div className="mt-2 grid gap-2 md:grid-cols-2">
                    <input className="field" placeholder="Lý do trễ" value={job.delayReason} onChange={(event) => patchJob(job.id, { delayReason: event.target.value })} />
                    <input className="field" placeholder="Cách khắc phục" value={job.recoveryNote} onChange={(event) => patchJob(job.id, { recoveryNote: event.target.value })} />
                  </div>
                ) : null}
                <label className="mt-2 inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-[#9A3412]">
                  Thêm ảnh hạng mục
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (!file) return;
                      void uploadSitePhoto(file).then((saved) => patchJob(job.id, { photos: [...job.photos, saved.file_url] })).catch((err: unknown) => {
                        setError(err instanceof ApiError ? err.message : "Không lưu được ảnh.");
                      });
                    }}
                  />
                </label>
                {job.photos.length ? <p className="text-sm text-slate-500">{job.photos.length} ảnh của hạng mục này</p> : null}
              </article>
            );
          })}
          {jobs.length === 0 ? <p className="rounded-2xl bg-white px-4 py-6 text-sm text-slate-600 ring-1 ring-slate-200">Chưa có việc. Quản lý tạo đầu mục khi mở dự án, hoặc thêm hạng mục bên dưới.</p> : null}
          <form className="flex flex-wrap gap-2" onSubmit={(event) => void addJob(event)}>
            <input className="field min-w-0 flex-1" placeholder="Thêm hạng mục mới" value={newJob} onChange={(event) => setNewJob(event.target.value)} />
            <button className="btn btn-secondary" disabled={saving}>Thêm việc</button>
          </form>
        </section>

        <aside className="space-y-3">
          <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h3 className="font-semibold text-slate-950">Hiện trạng ban đầu</h3>
            {opening?.requirement ? <p className="mt-2 text-sm text-slate-700"><b>Yêu cầu.</b> {opening.requirement}</p> : null}
            {opening?.proposal ? <p className="mt-1 text-sm text-slate-700"><b>Đề xuất.</b> {opening.proposal}</p> : null}
            {opening?.caution ? <p className="mt-1 text-sm text-slate-700"><b>Lưu ý.</b> {opening.caution}</p> : null}
            {opening?.heads?.length ? (
              <ul className="mt-2 space-y-1 text-sm text-slate-700">
                {opening.heads.map((head) => <li key={head.id}>{head.title}{head.detail ? ` · ${head.detail}` : ""}</li>)}
              </ul>
            ) : null}
            {opening?.photos?.length ? (
              <div className="mt-3 flex gap-2 overflow-x-auto">
                {opening.photos.map((photo) => (
                  <a key={photo.id} href={photo.file_url} target="_blank" rel="noreferrer" className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.file_url} alt={photo.title} className="h-20 w-20 rounded-xl object-cover" />
                  </a>
                ))}
              </div>
            ) : <p className="mt-2 text-sm text-slate-500">Chưa có ảnh hiện trạng lúc mở dự án.</p>}
            {opening?.survey ? <p className="mt-2 text-sm"><Link className="font-semibold text-[#9A3412]" href={`/surveys/${opening.survey.id}`}>Đánh giá thực địa {opening.survey.code}</Link></p> : null}
          </section>

          <section className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h3 className="font-semibold text-slate-950">Vấn đề của ngày</h3>
            <textarea className="field min-h-20 py-2" placeholder="Việc của ngày, ngoài từng hạng mục" value={dayNote} onChange={(event) => setDayNote(event.target.value)} />
            <textarea className="field min-h-16 py-2" placeholder="Sự cố" value={incident} onChange={(event) => setIncident(event.target.value)} />
            <textarea className="field min-h-16 py-2" placeholder="Chỉ đạo" value={instruction} onChange={(event) => setInstruction(event.target.value)} />
            <textarea className="field min-h-16 py-2" placeholder="Cách xử lý" value={remedy} onChange={(event) => setRemedy(event.target.value)} />
            <PhotoCapture value={photos} onChange={setPhotos} emptyLabel="Ảnh báo cáo ngày" />
            <button type="button" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-800" onClick={() => capture()}>
              <MapPin className="size-4" />
              {gpsLoading ? "Đang lấy GPS…" : fix ? "Đã có GPS" : "Lấy GPS"}
            </button>
            {gpsError ? <p className="text-sm text-amber-800">{gpsError}</p> : null}
            {fence.message ? <p className="text-sm text-slate-600">{fence.message}</p> : null}
          </section>

          <section id="cham-cong" className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h3 className="font-semibold text-slate-950">Chấm công ngày này</h3>
            <p className="mt-1 text-sm text-slate-600">Bật tên là có mặt, ca 07:30–17:00. Tắt là vắng. Giờ lẻ và xác nhận vẫn ở menu Chấm công.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {workers.map((worker) => (
                <button
                  key={worker.id}
                  type="button"
                  className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${present[worker.id] ? "bg-[#EA580C] text-[#111111]" : "bg-slate-50 text-slate-700 ring-1 ring-slate-200"}`}
                  onClick={() => setPresent((rows) => ({ ...rows, [worker.id]: !rows[worker.id] }))}
                >
                  {worker.full_name}
                </button>
              ))}
              {workers.length === 0 ? <p className="text-sm text-slate-500">Chưa có người trong danh sách nhân sự.</p> : null}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
