"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { DayHistory } from "@/components/manage/DayHistory";
import { PhotoCapture, type PhotoItem } from "@/components/report/PhotoCapture";
import { useGeolocation } from "@/hooks/useGeolocation";
import { getJson } from "@/lib/api/cache";
import { submitSiteDiary, uploadSitePhoto } from "@/lib/api/client";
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
  lines: { name: string; code?: string; description?: string }[];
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
  const { fix, loading: gpsLoading, error: gpsError, capture } = useGeolocation();
  const [projectName, setProjectName] = useState(projectId);
  const [geofence, setGeofence] = useState<Array<[number, number]> | null>(null);
  const [gpsRequired, setGpsRequired] = useState(false);
  const [fenceMode, setFenceMode] = useState("Off");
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
  const [loading, setLoading] = useState(true);
  const loadToken = useRef(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fence = useMemo(
    () => evaluateGeofence(fenceMode, fix?.lat, fix?.lng, geofence),
    [fenceMode, fix?.lat, fix?.lng, geofence],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => capture(), 0);
    return () => window.clearTimeout(timer);
  }, [capture]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load(date, false);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, date]);

  async function load(day: string, force = false) {
    const token = ++loadToken.current;
    setLoading(true);
    setError("");
    try {
      const entry = await getJson(`/api/projects/${encodeURIComponent(projectId)}/day?date=${day}`, force);
      if (token !== loadToken.current) return;
      const pack = (entry.body || {}) as {
        message?: string;
        projectName?: string;
        geofence?: Array<[number, number]> | null;
        gpsRequired?: boolean;
        geofenceEnforcement?: string;
        phase?: { label?: string };
        heads?: { id: string; title: string; detail?: string }[];
        tasks?: Record<string, unknown>[];
        rows?: Record<string, unknown>[];
        workers?: Worker[];
        attendance?: { worker_id: string; work_date: string; status: string }[];
      };
      if (!entry.ok) throw new ApiError(pack.message || "Không tải được việc của công trình.", entry.status);
      setProjectName(pack.projectName || projectId);
      setGeofence(pack.geofence?.length ? pack.geofence : null);
      setGpsRequired(Boolean(pack.gpsRequired));
      setFenceMode(pack.geofenceEnforcement || "Off");
      const opened = { phase: pack.phase, heads: pack.heads || [] };
      setOpening(opened);
      const schedule = { tasks: pack.tasks || [] };
      const diary = { rows: pack.rows || [] };
      const attendance = { workers: pack.workers || [], rows: pack.attendance || [] };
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
      setWeather(dayRow ? String(dayRow.weather || "Nắng") : "Nắng");
      setSiteCondition(dayRow ? String(dayRow.site_condition || "Tốt") : "Tốt");
      setSafety(dayRow ? String(dayRow.safety_status || "Tốt") : "Tốt");
      setDayNote(dayRow ? String(dayRow.work_note || "") : "");
      setIncident(dayRow ? String(dayRow.incident_note || "") : "");
      setInstruction(dayRow ? String(dayRow.instruction_note || "") : "");
      setRemedy(dayRow ? String(dayRow.remedy_note || "") : "");
      const listed = (schedule.tasks || []).map((task) => {
          const id = String(task.id);
          const taskLines = Array.isArray(task.lines) ? task.lines as { name: string; code?: string; description?: string }[] : [];
          const mode = modeOf(task.actualStart ? String(task.actualStart) : null, task.actualEnd ? String(task.actualEnd) : null);
          const prior = notes.get(id);
          return {
            id,
            code: String(task.code || ""),
            subject: String(task.subject || ""),
            plannedStart: task.plannedStart ? String(task.plannedStart) : null,
            plannedEnd: task.plannedEnd ? String(task.plannedEnd) : null,
            actualStart: task.actualStart ? String(task.actualStart) : null,
            actualEnd: task.actualEnd ? String(task.actualEnd) : null,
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
            lines: taskLines,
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
          lines: [],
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
      const savedPhotos = dayRow && Array.isArray(dayRow.image_urls) ? dayRow.image_urls.map(String).filter(Boolean) : [];
      setPhotos(savedPhotos.map((url, index) => ({
        id: `saved-${day}-${index}`,
        fileName: `Ảnh ${index + 1}`,
        previewUrl: url,
        remoteUrl: url,
      })));
      if (window.location.hash === "#cham-cong") {
        document.getElementById("cham-cong")?.scrollIntoView();
      }
    } catch (err) {
      if (token !== loadToken.current) return;
      setError(err instanceof ApiError ? err.message : "Không tải được ngày công trường.");
    } finally {
      if (token !== loadToken.current) return;
      setLoading(false);
    }
  }

  function patchJob(id: string, next: Partial<Job>) {
    setJobs((rows) => rows.map((row) => (row.id === id ? { ...row, ...next } : row)));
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
    if (gpsRequired && (fix?.lat == null || fix?.lng == null)) {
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
      const lines = job.lines || [];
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
    void load(date, true);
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
    <div className="space-y-4 pb-16 lg:pb-0">
      {error ? <ErrorBanner message={error} /> : null}
      {notice ? <p className="rounded-2xl bg-[#FFF7ED] px-4 py-3 text-sm text-[#9A3412]">{notice}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm font-semibold text-slate-950">{projectName}{opening?.phase?.label ? ` · ${opening.phase.label}` : ""}</p>
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">Xong {counts.xong}</span>
        <span className="rounded-full bg-[#FFF7ED] px-2.5 py-1 text-xs font-semibold text-[#9A3412]">Đang {counts.dang}</span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">Cần làm {counts.chua}</span>
        <DayHistory code={projectId} />
        <div className="hidden lg:block">
          <button type="button" className="btn btn-primary" disabled={saving || loading} onClick={() => void onSave()}>
            {saving ? "Đang lưu…" : "Lưu ngày"}
          </button>
        </div>
      </div>

      <div className="grid gap-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200 md:grid-cols-4">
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

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_18rem]">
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
                      {childOpen ? <JobEditor job={job} date={date} lines={job.lines || []} ask={ask} onAsk={setAsk} onPatch={patchJob} onAlbum={setAlbum} onError={setError} /> : null}
                    </div>
                  );
                }) : null}
              </article>
            );
          })}
          {jobs.length === 0 ? <p className="rounded-2xl bg-white px-4 py-6 text-sm text-slate-600 ring-1 ring-slate-200">Chưa có hạng mục. Admin thêm ở tab Tài liệu.</p> : null}
        </section>

        <aside className="space-y-2">
          <section className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <textarea className="field min-h-16 py-2" placeholder="Ghi chú của ngày" value={dayNote} onChange={(event) => setDayNote(event.target.value)} />
            <details>
              <summary className="min-h-11 cursor-pointer text-sm font-semibold text-slate-800">Sự cố, chỉ đạo, cách xử lý</summary>
              <div className="space-y-2 pt-2">
                <textarea className="field min-h-16 py-2" placeholder="Sự cố" value={incident} onChange={(event) => setIncident(event.target.value)} />
                <textarea className="field min-h-16 py-2" placeholder="Chỉ đạo" value={instruction} onChange={(event) => setInstruction(event.target.value)} />
                <textarea className="field min-h-16 py-2" placeholder="Cách xử lý" value={remedy} onChange={(event) => setRemedy(event.target.value)} />
              </div>
            </details>
            <PhotoCapture value={photos} onChange={setPhotos} emptyLabel="Chưa có ảnh ngày" compact />
            <button type="button" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-800" onClick={() => capture()}>
              <MapPin className="size-4" />
              {gpsLoading ? "Đang lấy GPS…" : fix ? "Đã có GPS" : "Lấy GPS"}
            </button>
            {gpsError ? <p className="text-sm text-amber-800">{gpsError}</p> : null}
            {fence.message ? <p className="text-sm text-slate-600">{fence.message}</p> : null}
          </section>

          <section id="cham-cong" className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <h3 className="text-sm font-semibold text-slate-950">Có mặt</h3>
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
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 px-4 lg:hidden">
        <button type="button" className="btn btn-primary w-full" disabled={saving || loading} onClick={() => void onSave()}>
          {saving ? "Đang lưu…" : "Lưu ngày"}
        </button>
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
  const [sending, setSending] = useState(false);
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
          {sending ? "Đang tải ảnh…" : "Thêm ảnh"}
          <input
            className="sr-only"
            type="file"
            accept="image/*"
            capture="environment"
            disabled={sending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              setSending(true);
              void uploadSitePhoto(file).then((saved) => onPatch(job.id, { photos: [...job.photos, saved.file_url] })).catch((err: unknown) => {
                onError(err instanceof ApiError ? err.message : "Không lưu được ảnh.");
              }).finally(() => setSending(false));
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
