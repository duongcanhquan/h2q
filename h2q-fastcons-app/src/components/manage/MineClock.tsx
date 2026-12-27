"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { clockAction, clockCheer, clockNowHoChiMinh, noteOffered, noteRequired, type ShiftMarks } from "@/lib/construction/staff-clock";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { foldSearch } from "@/lib/construction/supplier-catalog";
import { getJson, invalidateAfterMutation } from "@/lib/api/cache";
import { useGeolocation } from "@/hooks/useGeolocation";
import { geoAlreadyAllowed } from "@/lib/geo/clock-geo";

type Site = { id: string; name: string; project_id?: string; project_code?: string };
type Punch = { id: string; kind: string; at: string; review: string; note?: string; project_id?: string; customer_id?: string };
type MonthDay = { work_date: string; start: string; end: string; status: string; note: string; missing: boolean; project_id?: string };
type Claim = { id: string; work_date: string; kind: string; note: string; status: string; hours: number };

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
  const { fix, loading: gpsLoading, error: gpsError, captureClock } = useGeolocation();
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
  const [fullName, setFullName] = useState("");
  const [pendingKind, setPendingKind] = useState("");
  const [pane, setPane] = useState<"cham" | "thang">("cham");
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

  const picked = sites.find((site) => site.id === customerId);
  const done = punches.map((row) => row.kind);
  const main = clockAction(done);
  const shown = useMemo(() => {
    const needle = foldSearch(query);
    if (!needle) return sites;
    return sites.filter((site) => foldSearch(site.name).includes(needle));
  }, [query, sites]);
  const choosing = picking || !picked;
  const askNote = main === "tan" && noteOffered(now, marks);
  const dayClaims = claims.filter((row) => String(row.work_date).slice(0, 10) === pickedDay?.work_date);
  const locked = pane === "thang" ? monthClosed : closed;

  async function load(force = false) {
    const [mine, listed] = await Promise.all([
      getJson("/api/attendance/mine", force),
      getJson(`/api/attendance/claims?period=${encodeURIComponent(period)}&mine=1`, force),
    ]);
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
    const pack = (listed.body || {}) as { claims?: Claim[] };
    if (listed.ok) setClaims(pack.claims || []);
    setFullName(String(body.worker?.full_name || ""));
    setMessage(body.sql || "");
    const saved = typeof window === "undefined" ? "" : window.localStorage.getItem(STORE) || "";
    setCustomerId((current) => {
      if (current && list.some((site) => site.id === current)) return current;
      if (saved && list.some((site) => site.id === saved)) return saved;
      return list.length === 1 ? list[0].id : "";
    });
    if (list.length === 1) setPicking(false);
  }

  async function loadMonth(nextPeriod = period) {
    const seq = ++monthSeq.current;
    setMonthBusy(true);
    const [entry, listed] = await Promise.all([
      getJson(`/api/attendance/mine?month=1&period=${encodeURIComponent(nextPeriod)}`),
      getJson(`/api/attendance/claims?period=${encodeURIComponent(nextPeriod)}&mine=1`),
    ]);
    const body = (entry.body || {}) as { message?: string; month?: MonthDay[]; closed?: boolean };
    if (seq !== monthSeq.current) return;
    setMonthBusy(false);
    if (!entry.ok) {
      setMessage(body.message || "Không tải được tháng.");
      return;
    }
    setMonth((body.month || []) as MonthDay[]);
    setMonthClosed(Boolean(body.closed));
    const pack = (listed.body || {}) as { claims?: Claim[] };
    if (listed.ok) setClaims(pack.claims || []);
  }

  useEffect(() => {
    const boot = window.setTimeout(() => {
      void load();
      void geoAlreadyAllowed(navigator).then((ok) => {
        if (ok) void captureClock();
      }).catch(() => undefined);
    }, 0);
    const timer = window.setInterval(() => setNow(clockNowHoChiMinh()), 1_000);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(timer);
    };
    // Boot once on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [captureClock]);

  function choose(id: string) {
    setCustomerId(id);
    setPicking(false);
    setQuery("");
    window.localStorage.setItem(STORE, id);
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
    const fresh = await captureClock();
    const response = await fetch("/api/attendance/mine", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kind,
        customer_id: customerId,
        project_code: picked?.project_code || "",
        note: kind === "tan" ? note.trim() : "",
        lat: fresh?.lat ?? fix?.lat,
        lng: fresh?.lng ?? fix?.lng,
        accuracy: fresh?.accuracy ?? fix?.accuracy,
      }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không chấm được.");
      return;
    }
    setNote("");
    setPendingKind("");
    setMessage("");
    invalidateAfterMutation("/api/attendance/mine");
    await load(true);
    if (pane === "thang") await loadMonth(period);
  }

  function openMonth() {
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
  }

  async function sendClaim(kind: "lam_them" | "sua_ngay") {
    if (!pickedDay) return;
    const projectId = pickedDay.project_id || picked?.project_id || "";
    if (!projectId) {
      setPickedDay(null);
      setPane("cham");
      setPicking(true);
      setMessage("Chọn địa điểm làm việc trước.");
      return;
    }
    setBusy(true);
    const response = await fetch("/api/attendance/claims", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(kind === "lam_them" ? {
        claim_kind: "lam_them",
        work_date: pickedDay.work_date,
        project_id: projectId,
        note: claimNote,
        time_from: claimFrom,
        time_to: claimTo,
      } : {
        claim_kind: "sua_ngay",
        work_date: pickedDay.work_date,
        project_id: projectId,
        note: fixNote,
        time_from: fixFrom,
        time_to: fixTo,
      }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không gửi được yêu cầu.");
      return;
    }
    setClaimNote("");
    setFixNote("");
    setClaimMode("");
    setPickedDay(null);
    setMessage("Đã gửi yêu cầu.");
    invalidateAfterMutation("/api/attendance/claims");
    await loadMonth(period);
  }

  return (
    <div className="space-y-4">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-lg text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {locked ? <p className="rounded-2xl bg-slate-100 px-4 py-3 text-lg text-slate-700">Tháng đã chốt.</p> : null}
      <div className="clock-tabs">
        <button type="button" className={pane === "cham" ? "clock-tab is-on" : "clock-tab"} onClick={() => setPane("cham")}>Chấm</button>
        <button type="button" className={pane === "thang" ? "clock-tab is-on" : "clock-tab"} onClick={openMonth}>Tháng của tôi</button>
      </div>
      {pane === "cham" ? (
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(18rem,0.9fr)_minmax(0,1.1fr)]">
          <div className="space-y-4">
            <p className="text-center text-5xl font-semibold tracking-tight text-slate-950">{now}</p>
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
            {gpsError ? <p className="text-lg text-amber-800">{gpsError}</p> : null}
            <p className="hidden text-base text-slate-600 lg:block">Máy tính: bật Vị trí trong cài đặt máy, rồi Cho phép trình duyệt.</p>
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
                    <p className="text-2xl font-semibold text-slate-950">{clockCheer(pendingKind, fullName, now)}</p>
                    <button type="button" disabled={busy || closed} onClick={() => void punch(pendingKind)} className="btn btn-primary min-h-20 w-full text-2xl">
                      {busy ? (gpsLoading ? "Đang lấy vị trí…" : "Đang chấm…") : "Xác nhận"}
                    </button>
                    <button type="button" disabled={busy} onClick={() => setPendingKind("")} className="btn btn-secondary min-h-16 w-full text-xl">
                      Quay lại
                    </button>
                  </div>
                ) : main ? (
                  <button type="button" disabled={busy || closed} onClick={() => askPunch(main)} className="btn btn-primary min-h-20 w-full text-2xl">
                    {LABELS[main]}
                  </button>
                ) : (
                  <p className="rounded-2xl bg-[#FFF7ED] px-4 py-4 text-xl text-[#9A3412]">Đã tan ca.</p>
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
                        <td className="px-3 py-2 whitespace-nowrap" data-label="Công">{statusLabel(row.status)}</td>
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
                      ["Công", statusLabel(pickedDay.status)],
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
                <p key={row.id} className="rounded-xl bg-slate-50 px-3 py-2 text-sm">{row.kind === "lam_them" ? "Làm thêm" : "Sửa đổi"} · {row.status === "cho" ? "Chờ duyệt" : row.status === "nhan" ? "Đã nhận" : "Không nhận"} · {row.note}</p>
              )) : null}
              {monthClosed ? <p className="text-sm text-slate-600">Tháng đã chốt. Chỉ xem.</p> : (
                <>
                  <div className="clock-tabs">
                    <button type="button" className={claimMode === "sua_ngay" ? "clock-tab is-on" : "clock-tab"} onClick={() => setClaimMode("sua_ngay")}>Yêu cầu sửa đổi</button>
                    <button type="button" className={claimMode === "lam_them" ? "clock-tab is-on" : "clock-tab"} onClick={() => setClaimMode("lam_them")}>Đăng ký làm thêm</button>
                  </div>
                  {claimMode === "sua_ngay" ? (
                    <div className="space-y-3">
                      <label className="block"><span className="field-label">Lý do</span><textarea className="field mt-1 min-h-20" value={fixNote} onChange={(event) => setFixNote(event.target.value)} /></label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block"><span className="field-label">Giờ vào</span><input type="time" className="field mt-1" value={fixFrom} onChange={(event) => setFixFrom(event.target.value)} /></label>
                        <label className="block"><span className="field-label">Giờ ra</span><input type="time" className="field mt-1" value={fixTo} onChange={(event) => setFixTo(event.target.value)} /></label>
                      </div>
                      <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy} onClick={() => void sendClaim("sua_ngay")}>Gửi yêu cầu sửa đổi</button>
                    </div>
                  ) : null}
                  {claimMode === "lam_them" ? (
                    <div className="space-y-3">
                      <label className="block"><span className="field-label">Làm gì</span><textarea className="field mt-1 min-h-20" value={claimNote} onChange={(event) => setClaimNote(event.target.value)} /></label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block"><span className="field-label">Từ</span><input type="time" className="field mt-1" value={claimFrom} onChange={(event) => setClaimFrom(event.target.value)} /></label>
                        <label className="block"><span className="field-label">Đến</span><input type="time" className="field mt-1" value={claimTo} onChange={(event) => setClaimTo(event.target.value)} /></label>
                      </div>
                      <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy} onClick={() => void sendClaim("lam_them")}>Gửi đăng ký làm thêm</button>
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

function ClaimList({ claims }: { claims: Claim[] }) {
  return (
    <div className="space-y-2">
      <p className="field-label">Yêu cầu của tôi</p>
      {claims.length ? claims.map((row) => (
        <p key={row.id} className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">{String(row.work_date).slice(0, 10)} · {row.kind === "lam_them" ? "Làm thêm" : "Sửa đổi"} · {row.status === "cho" ? "Chờ duyệt" : row.status === "nhan" ? "Đã nhận" : "Không nhận"} · {row.note}</p>
      )) : <p className="text-sm text-slate-500">Chưa có yêu cầu tháng này.</p>}
    </div>
  );
}
