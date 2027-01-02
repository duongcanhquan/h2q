"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { clockAction, clockCheer, clockNowHoChiMinh, noteOffered, noteRequired, type ShiftMarks } from "@/lib/construction/staff-clock";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { foldSearch } from "@/lib/construction/supplier-catalog";
import { getJson, invalidateAfterMutation } from "@/lib/api/cache";
import { useGeolocation } from "@/hooks/useGeolocation";
import { geoQuietReady, geoRemembered, phoneScreen } from "@/lib/geo/clock-geo";
import { armClockAudio, playClockThanks } from "@/lib/geo/clock-audio";
import { backupLeaveClaim, clockFailClaim, todayBackup, gpsFailHelp, type GpsFail } from "@/lib/geo/clock-gate";
import { claimPhotoDay, claimPhotoHref, dayOtTaken, pastClaimDay, todayOtPending } from "@/lib/construction/claim-photo";
import { compressImageFile } from "@/lib/media/compress";
import { LeaveMine } from "@/components/manage/LeaveMine";

type Site = { id: string; name: string; project_id?: string; project_code?: string };
type Punch = { id: string; kind: string; at: string; review: string; note?: string; project_id?: string; customer_id?: string };
type MonthDay = { work_date: string; start: string; end: string; status: string; note: string; missing: boolean; project_id?: string; leave?: string };
type Claim = { id: string; work_date: string; kind: string; note: string; status: string; hours: number; time_from?: string | null; time_to?: string | null; photo_1?: string | null; photo_2?: string | null };

const LABELS: Record<string, string> = {
  vao: "Vào ca",
  tan: "Tan ca",
  tang_ca_vao: "Làm thêm cũ",
  tang_ca_ra: "Hết làm thêm cũ",
};

const STORE = "h2q-clock-customer";

function statusLabel(status: string) {
  if (status === "Nửa ngày") return "Nửa ca";
  if (status === "Có mặt") return "Đủ ca";
  return status || "Chưa chấm";
}

export function MineClock() {
  const { loading: gpsLoading, captureClock } = useGeolocation();
  const [gpsFail, setGpsFail] = useState<{ reason: GpsFail; at: string; phone: boolean } | null>(null);
  const [geoReady, setGeoReady] = useState(false);
  const [geoChecked, setGeoChecked] = useState(false);
  const thankAudio = useRef<HTMLAudioElement | null>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [query, setQuery] = useState("");
  const [picking, setPicking] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [punches, setPunches] = useState<Punch[]>([]);
  const [closed, setClosed] = useState(false);
  const [monthClosed, setMonthClosed] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [otMinutes, setOtMinutes] = useState(0);
  const [now, setNow] = useState(clockNowHoChiMinh());
  const [note, setNote] = useState("");
  const [period, setPeriod] = useState(todayInHoChiMinh().slice(0, 7));
  const [month, setMonth] = useState<MonthDay[]>([]);
  const [monthBusy, setMonthBusy] = useState(false);
  const monthSeq = useRef(0);
  const paneRef = useRef<"cham" | "thang" | "nghi">("cham");
  const [fullName, setFullName] = useState("");
  const [pendingKind, setPendingKind] = useState("");
  const [pane, setPane] = useState<"cham" | "thang" | "nghi">("cham");
  const [pickedDay, setPickedDay] = useState<MonthDay | null>(null);
  const [claimMode, setClaimMode] = useState<"" | "lam_them" | "sua_ngay">("");
  const [claimFrom, setClaimFrom] = useState("17:00");
  const [claimTo, setClaimTo] = useState("19:00");
  const [claimNote, setClaimNote] = useState("");
  const [fixFrom, setFixFrom] = useState("");
  const [fixTo, setFixTo] = useState("");
  const [fixNote, setFixNote] = useState("");
  const [claims, setClaims] = useState<Claim[]>([]);
  const [marks, setMarks] = useState<ShiftMarks>({});
  const [todayOtOpen, setTodayOtOpen] = useState(false);
  const [claimPhotos, setClaimPhotos] = useState<string[]>([]);
  const [claimsReady, setClaimsReady] = useState(false);

  const picked = sites.find((site) => site.id === customerId);
  const done = punches.map((row) => row.kind);
  const main = clockAction(done);
  const shown = useMemo(() => {
    const needle = foldSearch(query);
    if (!needle) return sites;
    return sites.filter((site) => foldSearch(site.name).includes(needle));
  }, [query, sites]);
  const choosing = picking || !picked;
  const gpsHelp = gpsFail ? gpsFailHelp(gpsFail.reason, gpsFail.phone, geoReady) : null;
  // Hộp ngày chỉ mở ở màn Chấm khi gửi chấm bù.
  const fromFail = pane === "cham" && Boolean(pickedDay);
  const askNote = main === "tan" && noteOffered(now, marks);
  const today = todayInHoChiMinh();
  const dayClaims = claims.filter((row) => String(row.work_date).slice(0, 10) === pickedDay?.work_date);
  const locked = pane === "thang" ? monthClosed : pane === "cham" ? closed : false;
  const otPending = todayOtPending(claims, today);
  const backup = todayBackup(claims, today, done);
  // Chừa một chỗ cho ảnh lúc tan ca khi báo giờ vào riêng.
  const photoLimit = fromFail && (backup || (!done.includes("vao") && !fixTo)) ? 1 : 2;
  const otTaken = dayOtTaken(claims, today);
  const pastDay = pickedDay ? pastClaimDay(pickedDay.work_date, today) : false;
  const dayOtLocked = Boolean(pickedDay && dayOtTaken(claims, pickedDay.work_date));
  const dayOtPending = Boolean(pickedDay && todayOtPending(claims, pickedDay.work_date));

  async function load(force = false) {
    try {
      const mine = await getJson("/api/attendance/mine", force);
      const listed = await getJson(`/api/attendance/claims?period=${encodeURIComponent(todayInHoChiMinh().slice(0, 7))}&mine=1`, force);
      const body = (mine.body || {}) as {
        message?: string;
        sites?: Site[];
        punches?: Punch[];
        closed?: boolean;
        otMinutes?: number;
        marks?: ShiftMarks;
        worker?: { full_name?: string };
        sql?: string;
      };
      if (!mine.ok) {
        setMessage(body.message || "Không tải được chấm công.");
        return;
      }
      const list = (body.sites || []) as Site[];
      setSites(list);
      setPunches(body.punches || []);
      setClosed(Boolean(body.closed));
      setOtMinutes(Number(body.otMinutes) || 0);
      setMarks((body.marks || {}) as ShiftMarks);
      const pack = (listed.body || {}) as { claims?: Claim[]; message?: string };
      if (listed.ok && paneRef.current === "cham") {
        setClaims(pack.claims || []);
        setClaimsReady(true);
      }
      setFullName(String(body.worker?.full_name || ""));
      setMessage(listed.ok ? (body.sql || "") : (pack.message || "Không tải được yêu cầu làm thêm."));
      const saved = typeof window === "undefined" ? "" : window.localStorage.getItem(STORE) || "";
      setCustomerId((current) => {
        if (current && list.some((site) => site.id === current)) return current;
        if (saved && list.some((site) => site.id === saved)) return saved;
        return list.length === 1 ? list[0].id : "";
      });
      if (list.length === 1) setPicking(false);
    } catch {
      setMessage("Không tải được chấm công.");
    }
  }

  async function loadMonth(nextPeriod = period) {
    const seq = ++monthSeq.current;
    setMonthBusy(true);
    try {
      const [entry, listed] = await Promise.all([
        getJson(`/api/attendance/mine?month=1&period=${encodeURIComponent(nextPeriod)}`),
        getJson(`/api/attendance/claims?period=${encodeURIComponent(nextPeriod)}&mine=1`),
      ]);
      const body = (entry.body || {}) as { message?: string; month?: MonthDay[]; closed?: boolean };
      if (seq !== monthSeq.current) return;
      if (!entry.ok) {
        setMessage(body.message || "Không tải được tháng.");
        return;
      }
      setMonth((body.month || []) as MonthDay[]);
      setMonthClosed(Boolean(body.closed));
      const pack = (listed.body || {}) as { claims?: Claim[]; message?: string };
      if (listed.ok && paneRef.current === "thang") {
        setClaims(pack.claims || []);
        setClaimsReady(true);
      }
      if (!listed.ok) setMessage(pack.message || "Không tải được yêu cầu làm thêm.");
    } catch {
      if (seq === monthSeq.current) setMessage("Không tải được tháng.");
    } finally {
      if (seq === monthSeq.current) setMonthBusy(false);
    }
  }

  useEffect(() => {
    const boot = window.setTimeout(() => {
      void load();
      const remembered = geoRemembered(window.localStorage);
      if (remembered) {
        setGeoReady(true);
        void warmClock();
      }
      void geoQuietReady(navigator, window.localStorage).then((ok) => {
        setGeoReady(ok);
        setGeoChecked(true);
        if (ok && !remembered) void warmClock();
      }).catch(() => {
        setGeoReady(false);
        setGeoChecked(true);
      });
    }, 0);
    const timer = window.setInterval(() => setNow(clockNowHoChiMinh()), 1_000);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(timer);
    };
  }, []);

  function choose(id: string) {
    setCustomerId(id);
    setPicking(false);
    setQuery("");
    window.localStorage.setItem(STORE, id);
  }

  async function warmClock() {
    const fresh = await captureClock();
    if (fresh.ok) {
      setGeoReady(true);
      setGpsFail(null);
      return;
    }
    if (fresh.reason === "tu_choi") {
      setGeoReady(false);
      setGpsFail({ reason: fresh.reason, at: clockNowHoChiMinh(), phone: phoneScreen() });
    }
  }

  async function allowGeo() {
    setBusy(true);
    setMessage("");
    try {
      const fresh = await captureClock();
      if (!fresh.ok) {
        if (fresh.reason === "tu_choi") setGeoReady(false);
        setGpsFail({ reason: fresh.reason, at: clockNowHoChiMinh(), phone: phoneScreen() });
        return;
      }
      setGeoReady(true);
      setGeoChecked(true);
      setGpsFail(null);
    } finally {
      setBusy(false);
    }
  }

  function askPunch(kind: string) {
    if (!customerId) {
      setPicking(true);
      setMessage(sites.length ? "Chọn địa điểm làm việc." : "Bạn chưa được giao địa điểm làm việc nào.");
      return;
    }
    if (kind === "tan" && noteRequired(now, marks) && !note.trim()) {
      setMessage("Tan ca trước 16:30 cần ghi chú.");
      return;
    }
    setMessage("");
    setGpsFail(null);
    setPendingKind(kind);
  }

  async function punch(kind: string) {
    if (!customerId) {
      setPicking(true);
      setMessage(sites.length ? "Chọn địa điểm làm việc." : "Bạn chưa được giao địa điểm làm việc nào.");
      return;
    }
    if (kind === "tan" && noteRequired(now, marks) && !note.trim()) {
      setMessage("Tan ca trước 16:30 cần ghi chú.");
      return;
    }
    setBusy(true);
    armClockAudio(thankAudio);
    try {
      const phone = phoneScreen();
      const device = phone ? "dien_thoai" : "may_tinh";
      const fresh = await captureClock();
      if (!fresh.ok) {
        if (fresh.reason === "tu_choi") setGeoReady(false);
        setGpsFail((old) => ({ reason: fresh.reason, at: old?.at || clockNowHoChiMinh(), phone }));
        void fetch("/api/attendance/mine", {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind, customer_id: customerId, project_code: picked?.project_code || "", gps_fail: fresh.reason, device }),
        }).catch(() => undefined);
        return;
      }
      setGpsFail(null);
      setGeoReady(true);
      const response = await fetch("/api/attendance/mine", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind,
          customer_id: customerId,
          project_code: picked?.project_code || "",
          note: kind === "tan" ? note.trim() : "",
          lat: fresh.lat,
          lng: fresh.lng,
          accuracy: fresh.accuracy,
          device,
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        setMessage(body.message || "Không chấm được.");
        return;
      }
      playClockThanks(kind, thankAudio);
      setNote("");
      setPendingKind("");
      setMessage("");
      invalidateAfterMutation("/api/attendance/mine");
      await load(true);
      if (pane === "thang") await loadMonth(period);
    } catch {
      setMessage("Không chấm được.");
    } finally {
      setBusy(false);
    }
  }

  function openMonth() {
    paneRef.current = "thang";
    setPane("thang");
    void loadMonth(period);
  }

  function openDay(row: MonthDay) {
    setPickedDay(row);
    setClaimMode("");
    setClaimNote("");
    setFixNote("");
    setFixFrom(row.start || "");
    setFixTo(row.end || "");
    setClaimFrom("17:00");
    setClaimTo("19:00");
    setClaimPhotos([]);
  }

  function askClockBackup(kind: string) {
    if (!gpsFail) return;
    const started = punches.find((row) => row.kind === "vao")?.at || "";
    const draft = clockFailClaim({ kind: backup ? "tan" : kind, at: gpsFail.at, reason: gpsFail.reason, started: started || backup?.from || "" });
    openBackup(started, punches.find((row) => row.kind === "vao")?.project_id || "", { ...draft, note: kind === "tan" && note.trim() ? `${draft.note} ${note.trim()}` : draft.note });
  }

  function openBackup(started: string, projectId: string, draft: { note: string; from: string; to: string }) {
    openDay({ work_date: today, start: started, end: "", status: started ? "Chưa tan ca" : "Chưa chấm", note: "", missing: false, project_id: projectId || picked?.project_id || "" });
    setMessage("");
    setPeriod(today.slice(0, 7));
    setMonthClosed(closed);
    setClaimMode("sua_ngay");
    setFixNote(draft.note);
    setFixFrom(draft.from);
    setFixTo(draft.to);
  }

  async function addClaimPhotos(files: FileList | null, limit = 2) {
    if (!files?.length) return;
    setBusy(true);
    const picked = Array.from(files);
    const next = [...claimPhotos];
    try {
      for (const file of picked) {
        if (next.length >= limit) break;
        const data = new FormData();
        data.append("file", await compressImageFile(file));
        const response = await fetch("/api/attendance/claim-photo", { method: "POST", credentials: "include", body: data });
        const body = await response.json();
        if (!response.ok) {
          setClaimPhotos(next.slice(0, 2));
          setMessage(body.message || "Không tải được ảnh.");
          return;
        }
        if (body.file_url) next.push(String(body.file_url));
      }
      setClaimPhotos(next.slice(0, 2));
    } catch {
      setClaimPhotos(next.slice(0, 2));
      setMessage("Không tải được ảnh.");
    } finally {
      setBusy(false);
    }
  }

  async function sendClaim(kind: "lam_them" | "sua_ngay", workDate: string, projectHint = "") {
    const projectId = projectHint || pickedDay?.project_id || picked?.project_id || "";
    if (!projectId) {
      setPickedDay(null);
      setPane("cham");
      monthSeq.current += 1;
      paneRef.current = "cham";
      setPicking(true);
      setMessage("Chọn địa điểm làm việc trước.");
      void load(true);
      return;
    }
    const photos = claimPhotoDay(kind, workDate, today) ? claimPhotos : [];
    setBusy(true);
    try {
      const response = await fetch("/api/attendance/claims", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(kind === "lam_them" ? {
          claim_kind: "lam_them",
          work_date: workDate,
          project_id: projectId,
          note: claimNote,
          time_from: claimFrom,
          time_to: claimTo,
          photo_1: photos[0] || "",
          photo_2: photos[1] || "",
        } : {
          claim_kind: "sua_ngay",
          work_date: workDate,
          project_id: projectId,
          note: fixNote,
          leave_report: fromFail && Boolean(backup),
          time_from: fixFrom,
          time_to: fixTo,
          photo_1: photos[0] || "",
          photo_2: photos[1] || "",
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        setMessage(body.message || "Không gửi được yêu cầu.");
        return;
      }
      setClaimNote("");
      if (fromFail) {
        setPendingKind("");
        setGpsFail(null);
      }
      setFixNote("");
      setClaimMode("");
      setClaimPhotos([]);
      setTodayOtOpen(false);
      setPickedDay(null);
      setMessage("Đã gửi yêu cầu.");
      invalidateAfterMutation("/api/attendance/claims");
      await load(true);
      if (fromFail) setMessage("Đã gửi yêu cầu. Chờ người duyệt công xử lý.");
      if (pane === "thang") await loadMonth(period);
    } catch {
      setMessage("Không gửi được yêu cầu.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-lg text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {locked ? <p className="rounded-2xl bg-slate-100 px-4 py-3 text-lg text-slate-700">Tháng đã chốt.</p> : null}
      <div className="clock-tabs">
        <button type="button" className={pane === "cham" ? "clock-tab is-on" : "clock-tab"} onClick={() => { monthSeq.current += 1; paneRef.current = "cham"; setPane("cham"); void load(true); }}>Chấm</button>
        <button type="button" className={pane === "thang" ? "clock-tab is-on" : "clock-tab"} onClick={openMonth}>Tháng của tôi</button>
        <button type="button" className={pane === "nghi" ? "clock-tab is-on" : "clock-tab"} onClick={() => { monthSeq.current += 1; paneRef.current = "nghi"; setPane("nghi"); }}>Xin nghỉ</button>
      </div>
      {pane === "nghi" ? <LeaveMine /> : pane === "cham" ? (
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(18rem,0.9fr)_minmax(0,1.1fr)]">
          <div className="space-y-4">
            <p className="text-center text-5xl font-semibold tracking-tight text-slate-950">{now}</p>
            {geoChecked && !geoReady ? (
              <div className="space-y-3">
                <button type="button" disabled={busy} onClick={() => void allowGeo()} className="btn btn-primary min-h-24 w-full text-3xl">
                  {busy ? "Đang lấy vị trí…" : "Cho phép vị trí"}
                </button>
                {gpsHelp && !pendingKind ? (
                  <div role="alert" className="space-y-2 rounded-2xl bg-amber-50 px-3 py-3 text-base text-amber-900 ring-1 ring-amber-300">
                    <p className="text-lg font-semibold">{gpsHelp.title}</p>
                    <ol className="list-decimal space-y-1 pl-5">
                      {gpsHelp.steps.map((step) => <li key={step}>{step}</li>)}
                    </ol>
                  </div>
                ) : (
                  <p className="text-center text-lg text-slate-700">Bấm một lần. Các lần sau máy tự lấy vị trí.</p>
                )}
              </div>
            ) : null}
            {choosing ? (
              <section className="space-y-3">
                <p className="text-xl font-semibold text-slate-950">Địa điểm làm việc</p>
                {sites.length > 5 ? (
                  <input className="field min-h-14 text-lg" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm địa điểm" aria-label="Tìm địa điểm làm việc" />
                ) : null}
                {sites.length === 0 ? <p className="text-lg text-slate-600">Chưa có địa điểm làm việc.</p> : null}
                <div className="grid gap-3">
                  {shown.map((site) => (
                    <button
                      key={site.id}
                      type="button"
                      aria-pressed={customerId === site.id}
                      onClick={() => choose(site.id)}
                      className={`min-h-16 rounded-2xl px-4 py-4 text-left ring-1 ${customerId === site.id ? "bg-[#EA580C] font-semibold text-[#111111] ring-[#EA580C]" : "bg-white text-slate-900 ring-slate-200"}`}
                    >
                      <span className="block text-xl">{site.name}</span>
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <button type="button" onClick={() => setPicking(true)} className="flex min-h-16 w-full items-center justify-between rounded-2xl bg-white px-4 text-left ring-1 ring-slate-200">
                <span className="block text-xl font-semibold text-slate-950">{picked?.name}</span>
                <span className="text-lg font-semibold text-[#9A3412]">Đổi địa điểm</span>
              </button>
            )}
            {geoChecked && !geoReady ? <p className="hidden text-base text-slate-600 lg:block">Máy tính: bật Vị trí trong cài đặt máy, rồi Cho phép trình duyệt.</p> : null}
            {!choosing ? (
              <>
                {askNote ? (
                  <label className="block">
                    <span className="field-label text-lg">Ghi chú tan ca{noteRequired(now, marks) ? " (bắt buộc)" : ""}</span>
                    <textarea className="field mt-1 min-h-20 text-lg" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Lý do về sớm" aria-label="Ghi chú tan ca" />
                  </label>
                ) : null}
                {pendingKind ? (
                  <div className="space-y-3 rounded-2xl bg-[#FFF7ED] px-4 py-4 ring-1 ring-orange-200">
                    {gpsHelp ? (
                      <div role="alert" className="space-y-2 rounded-2xl bg-amber-50 px-3 py-3 text-base text-amber-900 ring-1 ring-amber-300">
                        <p className="text-lg font-semibold">Chưa ghi công. {gpsHelp.title}</p>
                        <ol className="list-decimal space-y-1 pl-5">
                          {gpsHelp.steps.map((step) => <li key={step}>{step}</li>)}
                        </ol>
                      </div>
                    ) : (
                      <>
                        <p className="text-2xl font-semibold text-slate-950">{clockCheer(pendingKind, fullName, now)}</p>
                        {backup ? <p className="text-base text-amber-900">Máy sẽ ghi giờ vào là {now}. Muốn giữ giờ {backup.from} đã báo thì phải chờ người duyệt chấp nhận.</p> : null}
                      </>
                    )}
                    <button type="button" disabled={busy || closed || (!geoReady && !gpsHelp)} onClick={() => void punch(pendingKind)} className="btn btn-primary min-h-24 w-full text-3xl">
                      {busy ? (gpsLoading ? "Đang lấy vị trí…" : "Đang chấm…") : gpsHelp ? "Thử lại" : "Xác nhận"}
                    </button>
                    {gpsHelp ? (
                      <button type="button" disabled={busy || closed} onClick={() => askClockBackup(pendingKind)} className="btn btn-secondary min-h-16 w-full text-xl">
                        Gửi yêu cầu chấm bù
                      </button>
                    ) : null}
                    <button type="button" disabled={busy} onClick={() => { setGpsFail(null); setPendingKind(""); }} className="btn btn-secondary min-h-16 w-full text-xl">
                      Quay lại
                    </button>
                  </div>
                ) : backup ? (
                  <div className="space-y-3 rounded-2xl bg-[#FFF7ED] px-4 py-4 ring-1 ring-orange-200">
                    <p className="text-xl font-semibold text-slate-950">Yêu cầu chấm bù hôm nay: {backup.approved ? "Đã nhận" : "Chờ duyệt"}</p>
                    <p className="text-lg text-slate-800">Vào {backup.from}{backup.to ? ` · Ra ${backup.to}` : " · Chưa báo giờ ra"}</p>
                    {backup.to ? null : (
                      <>
                        <button type="button" disabled={busy || closed} onClick={() => openBackup("", "", backupLeaveClaim(backup.from, clockNowHoChiMinh()))} className="btn btn-primary min-h-24 w-full text-3xl">
                          Báo giờ tan ca
                        </button>
                        <p className="text-base text-slate-700">Bấm khi hết ca để gửi đủ giờ vào và giờ ra cho người duyệt.</p>
                        <button type="button" disabled={busy || closed} onClick={() => askPunch("vao")} className="btn btn-secondary min-h-12 w-full text-base">
                          Vẫn chấm vào ca lúc {now}
                        </button>
                      </>
                    )}
                  </div>
                ) : main ? (
                  <button type="button" disabled={busy || closed || !geoReady} onClick={() => askPunch(main)} className="btn btn-primary min-h-24 w-full text-3xl">
                    {LABELS[main]}
                  </button>
                ) : (
                  <p className="rounded-2xl bg-[#FFF7ED] px-4 py-4 text-xl text-[#9A3412]">Đã tan ca.</p>
                )}
                {closed || !claimsReady ? null : otPending ? (
                  <p className="rounded-2xl bg-white px-4 py-3 text-lg text-slate-700 ring-1 ring-slate-200">Làm thêm hôm nay: Chờ duyệt</p>
                ) : otTaken ? (
                  <p className="rounded-2xl bg-white px-4 py-3 text-lg text-slate-700 ring-1 ring-slate-200">Làm thêm hôm nay: Đã nhận</p>
                ) : todayOtOpen ? (
                  <div className="space-y-3 rounded-2xl bg-white px-4 py-4 ring-1 ring-slate-200">
                    <p className="text-xl font-semibold text-slate-950">Đăng ký làm thêm hôm nay</p>
                    <label className="block"><span className="field-label text-lg">Làm gì</span><textarea className="field mt-1 min-h-20 text-lg" value={claimNote} onChange={(event) => setClaimNote(event.target.value)} /></label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block"><span className="field-label">Từ</span><input type="time" className="field mt-1 min-h-12 text-lg" value={claimFrom} onChange={(event) => setClaimFrom(event.target.value)} /></label>
                      <label className="block"><span className="field-label">Đến</span><input type="time" className="field mt-1 min-h-12 text-lg" value={claimTo} onChange={(event) => setClaimTo(event.target.value)} /></label>
                    </div>
                    <button type="button" className="btn btn-primary min-h-14 w-full text-xl" disabled={busy} onClick={() => void sendClaim("lam_them", today, picked?.project_id || "")}>Gửi đăng ký làm thêm</button>
                    <button type="button" className="btn btn-secondary min-h-12 w-full text-lg" disabled={busy} onClick={() => setTodayOtOpen(false)}>Quay lại</button>
                  </div>
                ) : (
                  <button type="button" disabled={busy} onClick={() => { setClaimNote(""); setClaimFrom("17:00"); setClaimTo("19:00"); setTodayOtOpen(true); }} className={`btn w-full ${main ? "btn-secondary min-h-16 text-xl" : "btn-primary min-h-24 text-3xl"}`}>
                    Đăng ký làm thêm hôm nay
                  </button>
                )}
              </>
            ) : null}
            {otMinutes > 0 ? <p className="text-lg text-slate-700">Làm thêm cũ: {Math.round((otMinutes / 60) * 10) / 10} giờ</p> : null}
          </div>
          <div className="space-y-2">
            {punches.length ? (
              <button type="button" className="btn btn-secondary min-h-12 w-full lg:hidden" onClick={() => setShowLog((open) => !open)}>
                {showLog ? "Ẩn hôm nay" : "Hôm nay"}
              </button>
            ) : <p className="rounded-2xl bg-white px-4 py-3 text-lg text-slate-600 ring-1 ring-slate-200">Chưa có lần chấm hôm nay.</p>}
            {punches.length ? (
              <ul className={`list-rows space-y-2 ${showLog ? "" : "max-lg:hidden"}`}>
                {punches.map((row) => (
                  <li key={row.id} className="rounded-xl bg-white px-4 py-3 text-lg ring-1 ring-slate-200">
                    <b>{LABELS[row.kind] || row.kind}</b> · {row.at}
                    {row.review === "phu_quyet" ? " · Phủ quyết" : ""}
                    {row.note ? ` · ${row.note}` : ""}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <input type="month" className="field min-h-14 text-lg" value={period} onChange={(event) => {
            const nextPeriod = event.target.value;
            setPeriod(nextPeriod);
            void loadMonth(nextPeriod);
          }} aria-label="Tháng của tôi" />
          {monthBusy ? <p className="text-lg text-slate-500">Đang tải…</p> : month.length === 0 ? <p className="text-lg text-slate-500">Chưa có ngày trong tháng này.</p> : (
            <div className="phone-table overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
              <table className="w-full text-left text-base">
                <thead>
                  <tr className="bg-[#9A3412] text-sm uppercase tracking-wide text-white">
                    <th className="px-3 py-2">Ngày</th>
                    <th className="px-3 py-2">Vào</th>
                    <th className="px-3 py-2">Ra</th>
                    <th className="px-3 py-2">Công</th>
                    <th className="px-3 py-2">Yêu cầu</th>
                  </tr>
                </thead>
                <tbody>
                  {month.map((row, at) => {
                    const pending = claims.some((claim) => String(claim.work_date).slice(0, 10) === row.work_date && claim.status === "cho");
                    return (
                      <tr key={row.work_date} className={`cursor-pointer border-b border-slate-200 ${at % 2 ? "bg-slate-50" : "bg-white"}`} onClick={() => openDay(row)}>
                        <td className="px-3 py-2 whitespace-nowrap font-semibold text-slate-950" data-label="Ngày">{row.work_date}</td>
                        <td className="px-3 py-2 whitespace-nowrap" data-label="Vào">{row.start || "—"}</td>
                        <td className="px-3 py-2 whitespace-nowrap" data-label="Ra">{row.end || (row.status === "Chưa chấm" ? "—" : "chưa tan ca")}{row.missing && row.status !== "Chưa chấm" ? " · thiếu chấm" : ""}</td>
                        <td className="px-3 py-2" data-label="Công">{row.leave && row.status === "Chưa chấm" ? row.leave : statusLabel(row.status)}{row.leave && row.status !== "Chưa chấm" ? ` · ${row.leave}` : ""}</td>
                        <td className="px-3 py-2 font-semibold text-[#9A3412]" data-label="Yêu cầu">{pending ? "Chờ duyệt" : "Mở"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <ClaimList claims={claims} />
        </div>
      )}
      {pickedDay ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-2 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={pickedDay.work_date} onClick={() => setPickedDay(null)}>
          <div className="flex max-h-[94dvh] w-full max-w-lg flex-col rounded-2xl bg-white" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 rounded-t-2xl bg-[#9A3412] px-4 py-3">
              <h2 className="text-base font-bold uppercase tracking-wide text-white">{pickedDay.work_date}</h2>
              <button type="button" className="min-h-11 px-3 text-sm font-semibold text-white" onClick={() => setPickedDay(null)}>Đóng</button>
            </div>
            <div className="space-y-3 overflow-y-auto px-4 py-4">
              <p className="text-center text-3xl font-semibold tracking-tight text-slate-950">{now}</p>
              {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
              <div className="phone-table overflow-x-auto rounded-2xl ring-1 ring-slate-200">
                <table className="w-full text-left text-sm">
                  <thead><tr className="bg-[#9A3412] text-xs uppercase tracking-wide text-white"><th className="px-3 py-2">Chỉ số</th><th className="px-3 py-2">Số</th></tr></thead>
                  <tbody>
                    {[
                      ["Vào", pickedDay.start || "—"],
                      ["Ra", pickedDay.end || "—"],
                      ["Công", pickedDay.leave && pickedDay.status === "Chưa chấm" ? "Nghỉ" : statusLabel(pickedDay.status)],
                      ...(pickedDay.leave ? [["Nghỉ", pickedDay.leave]] : []),
                      ["Ghi chú", pickedDay.note || "—"],
                    ].map(([label, value], at) => (
                      <tr key={label} className={`border-b border-slate-200 ${at % 2 ? "bg-slate-50" : "bg-white"}`}>
                        <td className="px-3 py-2 font-semibold text-slate-700" data-label="Chỉ số">{label}</td>
                        <td className="px-3 py-2 text-slate-950" data-label="Số">{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {dayClaims.length ? dayClaims.map((row) => (
                <div key={row.id} className="space-y-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                  <p>{row.kind === "lam_them" ? "Làm thêm" : "Sửa đổi"} · {row.status === "cho" ? "Chờ duyệt" : row.status === "nhan" ? "Đã nhận" : "Không nhận"} · {row.note}</p>
                  <ClaimPhotos photo1={row.photo_1} photo2={row.photo_2} />
                </div>
              )) : null}
              {monthClosed ? <p className="text-sm text-slate-600">Tháng đã chốt. Chỉ xem.</p> : (
                <>
                  {fromFail ? null : <>
                  {!claimsReady ? <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm">Chưa tải được yêu cầu làm thêm.</p> : dayOtPending ? <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm">{pickedDay.work_date === today ? "Làm thêm hôm nay: Chờ duyệt" : "Ngày này đã gửi làm thêm. Đang chờ duyệt."}</p> : dayOtLocked ? <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm">{pickedDay.work_date === today ? "Làm thêm hôm nay: Đã nhận" : "Ngày này đã nhận làm thêm."}</p> : null}
                  <div className="clock-tabs">
                    <button type="button" className={claimMode === "sua_ngay" ? "clock-tab is-on" : "clock-tab"} onClick={() => setClaimMode("sua_ngay")}>Yêu cầu sửa đổi</button>
                    {!claimsReady || dayOtLocked ? null : <button type="button" className={claimMode === "lam_them" ? "clock-tab is-on" : "clock-tab"} onClick={() => setClaimMode("lam_them")}>Đăng ký làm thêm</button>}
                  </div>
                  </>}
                  {claimMode === "sua_ngay" ? (
                    <div className="space-y-3">
                      {fromFail ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-base text-amber-900">Ghi thêm nơi bạn đang làm và chụp ảnh ngay tại chỗ.{fixTo ? "" : " Nếu chưa tan ca thì để trống giờ ra. Hết ca, quay lại đây bấm Báo giờ tan ca."}</p> : null}
                      <label className="block"><span className="field-label">Lý do</span><textarea className="field mt-1 min-h-20" value={fixNote} onChange={(event) => setFixNote(event.target.value)} /></label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block"><span className="field-label">Giờ vào</span><input type="time" className="field mt-1" value={fixFrom} readOnly={fromFail && Boolean(backup)} onChange={(event) => setFixFrom(event.target.value)} /></label>
                        <label className="block"><span className="field-label">Giờ ra</span><input type="time" className="field mt-1" value={fixTo} onChange={(event) => setFixTo(event.target.value)} /></label>
                      </div>
                      {claimPhotoDay("sua_ngay", pickedDay.work_date, today) ? <ClaimPhotoField limit={photoLimit} photos={claimPhotos} busy={busy} onPick={(files) => void addClaimPhotos(files, photoLimit)} onDrop={(at) => setClaimPhotos((current) => current.filter((_, index) => index !== at))} /> : null}
                      <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy} onClick={() => void sendClaim("sua_ngay", pickedDay.work_date)}>Gửi yêu cầu sửa đổi</button>
                    </div>
                  ) : null}
                  {claimMode === "lam_them" && claimsReady && !dayOtLocked ? (
                    <div className="space-y-3">
                      <label className="block"><span className="field-label">Làm gì</span><textarea className="field mt-1 min-h-20" value={claimNote} onChange={(event) => setClaimNote(event.target.value)} /></label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block"><span className="field-label">Từ</span><input type="time" className="field mt-1" value={claimFrom} onChange={(event) => setClaimFrom(event.target.value)} /></label>
                        <label className="block"><span className="field-label">Đến</span><input type="time" className="field mt-1" value={claimTo} onChange={(event) => setClaimTo(event.target.value)} /></label>
                      </div>
                      {pastDay ? <ClaimPhotoField photos={claimPhotos} busy={busy} onPick={(files) => void addClaimPhotos(files)} onDrop={(at) => setClaimPhotos((current) => current.filter((_, index) => index !== at))} /> : null}
                      <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy} onClick={() => void sendClaim("lam_them", pickedDay.work_date)}>Gửi đăng ký làm thêm</button>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ClaimPhotos({ photo1, photo2 }: { photo1?: string | null; photo2?: string | null }) {
  const urls = [photo1, photo2].map((url) => claimPhotoHref(String(url || ""))).filter(Boolean);
  if (!urls.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {urls.map((url) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          <img src={url} alt="Ảnh minh chứng" className="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200" />
        </a>
      ))}
    </div>
  );
}

function ClaimPhotoField({ photos, busy, onPick, onDrop, limit = 2 }: { limit?: number; photos: string[]; busy: boolean; onPick: (files: FileList | null) => void; onDrop: (at: number) => void }) {
  return (
    <div className="block">
      <span className="field-label">Ảnh minh chứng</span>
      <input type="file" accept="image/jpeg,image/jpg,image/png,image/webp" multiple={limit > 1} className="field mt-1" disabled={busy || photos.length >= limit} onChange={(event) => { onPick(event.target.files); event.target.value = ""; }} />
      <div className="mt-2 flex flex-wrap gap-2">
        {photos.map((url, at) => {
          const href = claimPhotoHref(url);
          if (!href) return null;
          return (
            <div key={href} className="space-y-1">
              <a href={href} target="_blank" rel="noreferrer">
                <img src={href} alt="Ảnh minh chứng" className="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200" />
              </a>
              <button type="button" className="btn btn-secondary min-h-10 w-full text-sm" disabled={busy} onClick={() => onDrop(at)}>Bỏ ảnh</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ClaimList({ claims }: { claims: Claim[] }) {
  return (
    <div className="space-y-2">
      <p className="field-label">Yêu cầu của tôi</p>
      {claims.length ? claims.map((row) => (
        <div key={row.id} className="space-y-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
          <p>{String(row.work_date).slice(0, 10)} · {row.kind === "lam_them" ? "Làm thêm" : "Sửa đổi"} · {row.status === "cho" ? "Chờ duyệt" : row.status === "nhan" ? "Đã nhận" : "Không nhận"} · {row.note}</p>
          <ClaimPhotos photo1={row.photo_1} photo2={row.photo_2} />
        </div>
      )) : <p className="text-sm text-slate-500">Chưa có yêu cầu tháng này.</p>}
    </div>
  );
}
