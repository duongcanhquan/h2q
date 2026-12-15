"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { PhotoCapture, type PhotoItem } from "@/components/report/PhotoCapture";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useH2qSettings } from "@/hooks/useH2qSettings";
import { useProjectWbs } from "@/hooks/useProjectWbs";
import { submitSiteDiary, uploadSitePhoto } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { parseQuantity, reportRange } from "@/lib/construction/rules";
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
  isGroup: boolean;
  parentId: string | null;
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

type DayReport = {
  date: string;
  weather: string;
  site: string;
  safety: string;
  lines: { task: string; note: string; quantity: number | null }[];
  issues: string[];
  photos: string[];
};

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
  const [album, setAlbum] = useState<{ title: string; urls: string[] } | null>(null);
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});
  const [ask, setAsk] = useState<{ id: string; mode: Mode } | null>(null);
  const [span, setSpan] = useState(() => reportRange("week", date));
  const [report, setReport] = useState<DayReport[]>([]);
  const [reportSummary, setReportSummary] = useState({ days: 0, issues: 0, photos: 0 });
  const [reportNote, setReportNote] = useState("");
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
    const range = reportRange("week", date);
    setSpan(range);
    void readReport(range.from, range.to);
    // Chỉ mở tuần của ngày đang xem lúc vào công trình.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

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
            isGroup: Boolean(task.isGroup),
            parentId: task.parentId ? String(task.parentId) : null,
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
          isGroup: false,
          parentId: null,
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

  async function readReport(from: string, to: string) {
    setReportNote("");
    const response = await fetch(`/api/diaries?project=${encodeURIComponent(projectId)}&from=${from}&to=${to}`, { credentials: "include" });
    const body = (await response.json().catch(() => ({}))) as { message?: string; days?: DayReport[]; summary?: { days: number; issues: number; photos: number } };
    if (!response.ok) {
      setReport([]);
      setReportNote(body.message || "Không đọc được báo cáo.");
      return;
    }
    setReport(body.days || []);
    setReportSummary(body.summary || { days: 0, issues: 0, photos: 0 });
    if (!(body.days || []).length) setReportNote("Khoảng này chưa có báo cáo.");
  }

  function showRange(kind: "day" | "week" | "month") {
    const range = reportRange(kind, date);
    setSpan(range);
    void readReport(range.from, range.to);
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
    if (!window.confirm("Lưu ngày công trường này?")) {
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
    }

    const scheduleTasks = jobs.flatMap((job) => {
      const taskId = taskIds.get(job.id) || job.id;
      if (taskId.startsWith("head:") || job.isGroup) return [];
      if (job.mode === job.savedMode && job.delayReason === job.savedDelay && job.recoveryNote === job.savedRecovery) return [];
      const late = Boolean(job.plannedEnd && job.plannedEnd < date && job.mode !== "xong");
      if (late && !job.delayReason.trim()) {
        problems.push(`${job.subject} đang trễ, cần lý do.`);
        return [];
      }
      const actualStart = job.mode === "chua" ? null : job.actualStart || date;
      const actualEnd = job.mode === "xong" ? (job.savedMode === "xong" ? job.actualEnd || date : date) : null;
      return [{
        taskId,
        plannedStart: job.plannedStart,
        plannedEnd: job.plannedEnd,
        actualStart,
        actualEnd,
        delayReason: job.delayReason,
        recoveryNote: job.recoveryNote,
      }];
    });

    const measureItems = jobs.flatMap((job) => {
      const taskId = taskIds.get(job.id) || job.id;
      if (taskId.startsWith("head:") || job.isGroup) return [];
      const qty = parseQuantity(job.qty);
      if (!Number.isFinite(qty) || qty === 0) return [];
      const lines = tasks.find((task) => task.name === job.id)?.boq_items || [];
      const boqId = job.boqId || (lines.length === 1 ? lines[0].name : "");
      return [{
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
      }];
    });

    const marks = workers.flatMap((worker) => {
      const on = Boolean(present[worker.id]);
      if (on === Boolean(savedPresent[worker.id])) return [];
      return [{
        worker_id: worker.id,
        work_date: date,
        status: on ? "Có mặt" : "Vắng",
        start_time: "07:30",
        end_time: "17:00",
        note: "Ngày công trường",
      }];
    });

    await Promise.all([
      scheduleTasks.length ? fetch(`/api/projects/${encodeURIComponent(projectId)}/schedule`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tasks: scheduleTasks }),
      }).then(async (response) => {
        if (response.ok) return;
        const body = (await response.json().catch(() => ({}))) as { message?: string };
        problems.push(body.message || "Không cập nhật được tiến độ.");
      }) : Promise.resolve(),
      submitSiteDiary({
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
        lines: [
          {},
          ...jobs.flatMap((job) => {
            const taskId = taskIds.get(job.id) || job.id;
            if (taskId.startsWith("head:") || job.isGroup) return [];
            const qty = parseQuantity(job.qty);
            const hasLine = job.note.trim() || job.photos.length || Number.isFinite(qty);
            if (!hasLine) return [];
            return [{
              task: taskId,
              description: job.note || modeLabel(job.mode),
              quantity: Number.isFinite(qty) ? qty : undefined,
              image_urls: job.photos,
            }];
          }),
        ],
      }).catch((err: unknown) => {
        problems.push(err instanceof ApiError ? err.message : "Không lưu được báo cáo ngày.");
      }),
      measureItems.length ? fetch("/api/measurements", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: measureItems }),
      }).then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as { message?: string; errors?: string[] };
        if (!response.ok) problems.push(body.message || "Không gửi được số.");
        else if (body.errors?.length) problems.push(body.errors.join(" "));
      }) : Promise.resolve(),
      marks.length ? fetch("/api/attendance", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project_code: projectId, work_date: date, marks }),
      }).then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as { message?: string; errors?: string[] };
        if (!response.ok) problems.push(body.message || "Không chấm được công.");
        else if (body.errors?.length) problems.push(body.errors.join(" "));
      }) : Promise.resolve(),
    ]);

    if (problems.length) setError(problems.join(" "));
    else setNotice(jobs.some((job) => { const qty = parseQuantity(job.qty); return Number.isFinite(qty) && qty !== 0; }) ? "Đã lưu ngày. Số đã gõ chờ Xác nhận số." : "Đã lưu ngày.");
    setSaving(false);
    void load(date);
    void readReport(span.from, span.to);
  }

  const counts = {
    xong: jobs.filter((job) => job.mode === "xong").length,
    dang: jobs.filter((job) => job.mode === "dang").length,
    chua: jobs.filter((job) => job.mode === "chua").length,
  };
  const ordered = [...jobs].sort((a, b) => Number(a.mode === "xong") - Number(b.mode === "xong"));

  if (loading && jobs.length === 0) {
    return <p className="text-sm text-slate-600">Đang mở ngày công trường…</p>;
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

      <section className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
        <div className="flex flex-wrap items-end gap-2">
          <button type="button" data-quiet className="btn btn-secondary text-sm" onClick={() => showRange("day")}>Ngày này</button>
          <button type="button" data-quiet className="btn btn-secondary text-sm" onClick={() => showRange("week")}>Tuần này</button>
          <button type="button" data-quiet className="btn btn-secondary text-sm" onClick={() => showRange("month")}>Tháng này</button>
          <label className="text-xs text-slate-500">Từ
            <input className="field" type="date" value={span.from} onChange={(event) => setSpan({ ...span, from: event.target.value })} />
          </label>
          <label className="text-xs text-slate-500">Đến
            <input className="field" type="date" value={span.to} onChange={(event) => setSpan({ ...span, to: event.target.value })} />
          </label>
          <button type="button" data-quiet className="btn btn-primary text-sm" onClick={() => void readReport(span.from, span.to)}>Xem báo cáo</button>
        </div>
        <p className="text-sm text-slate-600">{reportSummary.days} ngày có báo cáo · {reportSummary.issues} ngày có sự cố · {reportSummary.photos} ảnh</p>
        {reportNote ? <p className="text-sm text-slate-500">{reportNote}</p> : null}
        <div className="space-y-2">
          {report.map((day) => (
            <article key={day.date} className="rounded-xl bg-slate-50 px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button type="button" data-quiet className="text-left text-sm font-semibold text-slate-950" onClick={() => setDate(day.date)}>{day.date}</button>
                <span className="text-xs text-slate-500">{[day.weather, day.site, day.safety].filter(Boolean).join(" · ")}</span>
              </div>
              <ul className="mt-1 space-y-1">
                {day.lines.slice(0, 4).map((line, index) => (
                  <li key={`${day.date}-${index}`} className="text-sm text-slate-800">
                    <span className="font-semibold">{line.task}.</span> {line.note}{line.quantity ? ` · ${line.quantity}` : ""}
                  </li>
                ))}
              </ul>
              {day.lines.length > 4 ? <p className="text-sm text-slate-500">và {day.lines.length - 4} dòng nữa</p> : null}
              {day.issues.length ? <p className="text-sm text-red-700">Sự cố: {day.issues.join(" · ")}</p> : null}
              {day.photos.length ? (
                <button type="button" data-quiet className="min-h-11 text-sm font-semibold text-[#9A3412]" onClick={() => setAlbum({ title: `Ảnh ${day.date}`, urls: day.photos })}>
                  Xem {day.photos.length} ảnh
                </button>
              ) : null}
            </article>
          ))}
        </div>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(18rem,0.7fr)]">
        <section className="space-y-2">
          {jobBlocks(ordered).map((block) => {
            const key = block.head?.id || block.rows[0]?.id || "";
            const open = Boolean(openIds[key]);
            const title = block.head?.subject || block.rows[0]?.subject || "";
            const done = block.rows.filter((job) => job.mode === "xong").length;
            return (
              <article key={key} className="rounded-2xl bg-white ring-1 ring-slate-200">
                <button type="button" data-quiet className="flex min-h-11 w-full items-start justify-between gap-3 px-3 py-2 text-left" onClick={() => setOpenIds((rows) => ({ ...rows, [key]: !rows[key] }))}>
                  <span className="min-w-0 flex-1 break-words font-semibold text-slate-950">{title}</span>
                  <span className="shrink-0 text-sm text-slate-500">{block.head ? `${done}/${block.rows.length}` : modeLabel(block.rows[0].mode)} · {open ? "Thu" : "Xổ"}</span>
                </button>
                {open ? block.rows.map((job) => {
                  const childOpen = !block.head || Boolean(openIds[job.id]);
                  return (
                    <div key={job.id} className="border-t border-slate-100 px-3 py-2">
                      {block.head ? (
                        <button type="button" data-quiet className="flex min-h-11 w-full items-start justify-between gap-3 py-2 text-left text-sm" onClick={() => setOpenIds((rows) => ({ ...rows, [job.id]: !rows[job.id] }))}>
                          <span className="min-w-0 flex-1 break-words">{job.subject}</span>
                          <span className="text-slate-500">{modeLabel(job.mode)}</span>
                        </button>
                      ) : null}
                      {childOpen ? <JobEditor job={job} date={date} lines={tasks.find((task) => task.name === job.id)?.boq_items || []} ask={ask} onAsk={setAsk} onPatch={patchJob} onAlbum={setAlbum} onError={setError} /> : null}
                    </div>
                  );
                }) : null}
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
          <section className="rounded-2xl bg-white px-3 py-2 ring-1 ring-slate-200">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-950">Hiện trạng ban đầu</h3>
              {opening?.photos?.length ? (
                <button type="button" className="min-h-11 text-sm font-semibold text-[#9A3412]" onClick={() => setAlbum({ title: "Hiện trạng ban đầu", urls: opening.photos!.map((photo) => photo.file_url) })}>
                  Xem {opening.photos.length} ảnh
                </button>
              ) : null}
            </div>
            {opening?.requirement || opening?.proposal || opening?.caution ? (
              <p className="mt-1 text-sm text-slate-700">
                {[opening.requirement, opening.proposal, opening.caution].filter(Boolean).join(" · ")}
              </p>
            ) : <p className="mt-1 text-sm text-slate-500">Chưa ghi yêu cầu, đề xuất hoặc lưu ý.</p>}
            {opening?.heads?.length ? <p className="mt-1 text-sm text-slate-600">{opening.heads.map((head) => head.title).join(", ")}</p> : null}
            {opening?.survey ? <p className="mt-1 text-sm"><Link className="font-semibold text-[#9A3412]" href={`/surveys/${opening.survey.id}`}>Thực địa {opening.survey.code}</Link></p> : null}
          </section>

          <section className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h3 className="font-semibold text-slate-950">Vấn đề của ngày</h3>
            <textarea className="field min-h-20 py-2" placeholder="Việc của ngày, ngoài từng hạng mục" value={dayNote} onChange={(event) => setDayNote(event.target.value)} />
            <textarea className="field min-h-16 py-2" placeholder="Sự cố" value={incident} onChange={(event) => setIncident(event.target.value)} />
            <textarea className="field min-h-16 py-2" placeholder="Chỉ đạo" value={instruction} onChange={(event) => setInstruction(event.target.value)} />
            <textarea className="field min-h-16 py-2" placeholder="Cách xử lý" value={remedy} onChange={(event) => setRemedy(event.target.value)} />
            <PhotoCapture value={photos} onChange={setPhotos} emptyLabel="Chưa có ảnh ngày" compact />
            {photos.length ? (
              <button type="button" className="min-h-11 text-sm font-semibold text-[#9A3412]" onClick={() => setAlbum({ title: "Ảnh của ngày", urls: photos.map((item) => item.previewUrl) })}>
                Xem ảnh của ngày
              </button>
            ) : null}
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
      {album ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={album.title} onClick={() => setAlbum(null)}>
          <div className="max-h-[80dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-4" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-slate-950">{album.title}</h3>
              <button type="button" className="min-h-11 px-3 text-sm font-semibold text-[#9A3412]" onClick={() => setAlbum(null)}>Đóng</button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {album.urls.map((url) => (
                <a key={url} href={url} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" loading="lazy" decoding="async" className="aspect-square w-full rounded-xl object-cover" />
                </a>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function jobBlocks(rows: Job[]) {
  const groups = rows.filter((job) => job.isGroup);
  const used = new Set<string>();
  const blocks: { head: Job | null; rows: Job[] }[] = [];
  for (const head of groups) {
    const children = rows.filter((job) => !job.isGroup && job.parentId === head.id);
    children.forEach((job) => used.add(job.id));
    used.add(head.id);
    blocks.push({ head, rows: children });
  }
  const loose = rows.filter((job) => !used.has(job.id) && !job.isGroup);
  const heads = loose.filter((job) => loose.some((other) => other.id !== job.id && (other.code.startsWith(`${job.code}.`) || other.code.startsWith(`${job.code}/`))));
  for (const head of heads) {
    const children = loose.filter((job) => job.id !== head.id && (job.code.startsWith(`${head.code}.`) || job.code.startsWith(`${head.code}/`)));
    children.forEach((job) => used.add(job.id));
    used.add(head.id);
    blocks.push({ head, rows: children });
  }
  for (const job of loose) {
    if (used.has(job.id)) continue;
    blocks.push({ head: null, rows: [job] });
  }
  return blocks.filter((block) => block.rows.length || block.head);
}

function JobEditor({
  job,
  date,
  lines,
  ask,
  onAsk,
  onPatch,
  onAlbum,
  onError,
}: {
  job: Job;
  date: string;
  lines: { name: string; code?: string; description?: string }[];
  ask: { id: string; mode: Mode } | null;
  onAsk: (next: { id: string; mode: Mode } | null) => void;
  onPatch: (id: string, next: Partial<Job>) => void;
  onAlbum: (album: { title: string; urls: string[] }) => void;
  onError: (message: string) => void;
}) {
  const late = Boolean(job.plannedEnd && job.plannedEnd < date && job.mode !== "xong");
  const pending = ask?.id === job.id ? ask.mode : null;
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-500">{job.code}{job.plannedEnd ? ` · hạn ${job.plannedEnd}` : ""}{late ? " · trễ" : ""}</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label={`Trạng thái ${job.subject}`}>
        {(["chua", "dang", "xong"] as Mode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            data-quiet
            className={`min-h-11 rounded-xl px-1 text-sm font-semibold leading-tight ${job.mode === mode ? "bg-[#EA580C] text-[#111111]" : "bg-slate-50 text-slate-700 ring-1 ring-slate-200"}`}
            onClick={() => onAsk(job.mode === mode ? null : { id: job.id, mode })}
          >
            {modeLabel(mode)}
          </button>
        ))}
      </div>
      {pending ? (
        <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-800">
          <p className="font-semibold">Chuyển {job.subject} sang {modeLabel(pending)}?</p>
          <p className="mt-1">{job.code || "Chưa có mã"}{job.plannedEnd ? ` · hạn ${job.plannedEnd}` : ""}</p>
          <p>Ghi chú: {job.note || "chưa có"}</p>
          <p>Khối lượng: {job.qty || "chưa gõ"}{job.accept ? " · nghiệm thu" : ""}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" data-quiet className="btn btn-primary text-sm" onClick={() => { onPatch(job.id, { mode: pending }); onAsk(null); }}>Xác nhận</button>
            <button type="button" data-quiet className="btn btn-secondary text-sm" onClick={() => onAsk(null)}>Huỷ</button>
          </div>
        </div>
      ) : null}
      <div className="grid gap-2 md:grid-cols-[minmax(0,1.4fr)_8rem_auto]">
        <input className="field" placeholder="Hôm nay đã làm gì, vướng gì" value={job.note} onChange={(event) => onPatch(job.id, { note: event.target.value })} />
        <input className="field" inputMode="decimal" placeholder="Khối lượng" value={job.qty} onChange={(event) => onPatch(job.id, { qty: event.target.value })} />
        <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="size-4" checked={job.accept} onChange={(event) => onPatch(job.id, { accept: event.target.checked })} />
          Nghiệm thu
        </label>
      </div>
      {lines.length > 1 ? (
        <select className="field" value={job.boqId} onChange={(event) => onPatch(job.id, { boqId: event.target.value })}>
          <option value="">Dòng định mức, nếu có số</option>
          {lines.map((line) => <option key={line.name} value={line.name}>{line.code} · {line.description}</option>)}
        </select>
      ) : null}
      {late ? (
        <div className="grid gap-2 md:grid-cols-2">
          <input className="field" placeholder="Lý do trễ" value={job.delayReason} onChange={(event) => onPatch(job.id, { delayReason: event.target.value })} />
          <input className="field" placeholder="Cách khắc phục" value={job.recoveryNote} onChange={(event) => onPatch(job.id, { recoveryNote: event.target.value })} />
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-[#9A3412]">
          Thêm ảnh
          <input
            className="sr-only"
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void uploadSitePhoto(file).then((saved) => onPatch(job.id, { photos: [...job.photos, saved.file_url] })).catch((err: unknown) => {
                onError(err instanceof ApiError ? err.message : "Không lưu được ảnh.");
              });
            }}
          />
        </label>
        {job.photos.length ? (
          <button type="button" data-quiet className="min-h-11 text-sm font-semibold text-[#9A3412]" onClick={() => onAlbum({ title: job.subject, urls: job.photos })}>
            Xem {job.photos.length} ảnh
          </button>
        ) : null}
      </div>
    </div>
  );
}
