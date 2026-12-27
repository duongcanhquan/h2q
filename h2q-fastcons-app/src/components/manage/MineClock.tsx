"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { clockAction, clockCheer, clockNowHoChiMinh, noteOffered, noteRequired, type ShiftMarks } from "@/lib/construction/staff-clock";
import { DeskTabs } from "@/components/ui/DeskTabs";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { foldSearch } from "@/lib/construction/supplier-catalog";
import { getJson, invalidateAfterMutation } from "@/lib/api/cache";
import { useGeolocation } from "@/hooks/useGeolocation";

type Site = { id: string; name: string; project_id?: string; project_code?: string };
type Punch = { id: string; kind: string; at: string; review: string; note?: string; project_id?: string; customer_id?: string };
type MonthDay = { work_date: string; start: string; end: string; status: string; note: string; missing: boolean };

const LABELS: Record<string, string> = {
  vao: "Vào ca",
  tan: "Tan ca",
  tang_ca_vao: "Làm thêm cũ",
  tang_ca_ra: "Hết làm thêm cũ",
};

const STORE = "h2q-clock-customer";

export function MineClock() {
  const { fix, loading: gpsLoading, error: gpsError, capture } = useGeolocation();
  const [sites, setSites] = useState<Site[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [query, setQuery] = useState("");
  const [picking, setPicking] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [punches, setPunches] = useState<Punch[]>([]);
  const [closed, setClosed] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [otMinutes, setOtMinutes] = useState(0);
  const [now, setNow] = useState(clockNowHoChiMinh());
  const [note, setNote] = useState("");
  const [period, setPeriod] = useState(todayInHoChiMinh().slice(0, 7));
  const [month, setMonth] = useState<MonthDay[]>([]);
  const [monthBusy, setMonthBusy] = useState(false);
  const monthSeq = useRef(0);
  const monthOpen = useRef(false);
  const [fullName, setFullName] = useState("");
  const [pendingKind, setPendingKind] = useState("");
  const [claimDate, setClaimDate] = useState(todayInHoChiMinh());
  const [claimFrom, setClaimFrom] = useState("17:00");
  const [claimTo, setClaimTo] = useState("19:00");
  const [claimNote, setClaimNote] = useState("");
  const [fixDate, setFixDate] = useState(todayInHoChiMinh());
  const [fixFrom, setFixFrom] = useState("");
  const [fixTo, setFixTo] = useState("");
  const [fixNote, setFixNote] = useState("");
  const [claims, setClaims] = useState<{ id: string; work_date: string; kind: string; note: string; status: string; hours: number }[]>([]);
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

  async function load(force = false) {
    const [mine, listed] = await Promise.all([
      getJson("/api/attendance/mine", force),
      getJson(`/api/attendance/claims?period=${encodeURIComponent(todayInHoChiMinh().slice(0, 7))}`, force),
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
    const pack = (listed.body || {}) as { claims?: { id: string; work_date: string; kind: string; note: string; status: string; hours: number }[] };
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
    const entry = await getJson(`/api/attendance/mine?month=1&period=${encodeURIComponent(nextPeriod)}`);
    const body = (entry.body || {}) as { message?: string; month?: MonthDay[] };
    if (seq !== monthSeq.current) return;
    setMonthBusy(false);
    if (!entry.ok) {
      setMessage(body.message || "Không tải được tháng.");
      return;
    }
    setMonth((body.month || []) as MonthDay[]);
  }

  useEffect(() => {
    const boot = window.setTimeout(() => {
      void load();
      void capture(true);
    }, 0);
    const timer = window.setInterval(() => setNow(clockNowHoChiMinh()), 1_000);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(timer);
    };
  }, [capture]);

  function choose(id: string) {
    setCustomerId(id);
    setPicking(false);
    setQuery("");
    window.localStorage.setItem(STORE, id);
  }

  function askPunch(kind: string) {
    if (!customerId) {
      setPicking(true);
      setMessage(sites.length ? "Chọn khách hàng." : "Bạn chưa được giao khách hàng nào.");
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
      setMessage(sites.length ? "Chọn khách hàng." : "Bạn chưa được giao khách hàng nào.");
      return;
    }
    if (kind === "tan" && noteRequired(now, marks) && !note.trim()) {
      setMessage("Tan ca trước 16:30 cần ghi chú.");
      return;
    }
    setBusy(true);
    const fresh = await capture(true);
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
    if (monthOpen.current) await loadMonth(period);
  }

  function onTab(_at: number, label: string) {
    if (label !== "Tháng của tôi") return;
    monthOpen.current = true;
    void loadMonth(period);
  }

  async function sendClaim(kind: "lam_them" | "sua_ngay") {
    if (!picked?.project_id) {
      setPicking(true);
      setMessage("Chọn khách hàng trước.");
      return;
    }
    setBusy(true);
    const response = await fetch("/api/attendance/claims", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(kind === "lam_them" ? {
        claim_kind: "lam_them",
        work_date: claimDate,
        project_id: picked.project_id,
        note: claimNote,
        time_from: claimFrom,
        time_to: claimTo,
      } : {
        claim_kind: "sua_ngay",
        work_date: fixDate,
        project_id: picked.project_id,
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
    setMessage("Đã gửi yêu cầu.");
    invalidateAfterMutation("/api/attendance/claims");
    await load(true);
  }

  return (
    <div className="space-y-4">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-lg text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {closed ? <p className="rounded-2xl bg-slate-100 px-4 py-3 text-lg text-slate-700">Tháng đã chốt.</p> : null}
      <DeskTabs tabs={["Chấm", "Xin làm thêm", "Xin sửa ngày", "Yêu cầu", "Tháng của tôi"]} onTab={onTab}>
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(18rem,0.9fr)_minmax(0,1.1fr)]">
      <div className="space-y-4">
      <p className="text-center text-5xl font-semibold tracking-tight text-slate-950">{now}</p>
      {choosing ? (
        <section className="space-y-3">
          <p className="text-xl font-semibold text-slate-950">Chọn khách hàng</p>
          {sites.length > 5 ? (
            <input className="field min-h-14 text-lg" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm khách hàng" aria-label="Tìm khách hàng" />
          ) : null}
          {sites.length === 0 ? <p className="text-lg text-slate-600">Chưa có khách hàng.</p> : null}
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
          <span className="text-lg font-semibold text-[#9A3412]">Đổi khách hàng</span>
        </button>
      )}
      {!choosing ? (
        <>
          {gpsError ? <p className="text-lg text-amber-800">{gpsError}</p> : null}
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
        ) : <p className="hidden text-sm text-slate-500 lg:block">Chưa có lần chấm hôm nay.</p>}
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
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.9fr)]">
        <div className="space-y-3">
          <label className="block"><span className="field-label text-lg">Ngày</span><input type="date" className="field mt-1 min-h-14 text-lg" value={claimDate} onChange={(event) => setClaimDate(event.target.value)} /></label>
          <label className="block"><span className="field-label text-lg">Làm gì</span><textarea className="field mt-1 min-h-20 text-lg" value={claimNote} onChange={(event) => setClaimNote(event.target.value)} /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="field-label text-lg">Từ</span><input type="time" className="field mt-1 min-h-14 text-lg" value={claimFrom} onChange={(event) => setClaimFrom(event.target.value)} /></label>
            <label className="block"><span className="field-label text-lg">Đến</span><input type="time" className="field mt-1 min-h-14 text-lg" value={claimTo} onChange={(event) => setClaimTo(event.target.value)} /></label>
          </div>
          <button type="button" className="btn btn-primary min-h-16 w-full text-xl" disabled={busy || closed} onClick={() => void sendClaim("lam_them")}>Gửi xin làm thêm</button>
        </div>
      </div>
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.9fr)]">
        <div className="space-y-3">
          <label className="block"><span className="field-label text-lg">Ngày</span><input type="date" className="field mt-1 min-h-14 text-lg" value={fixDate} onChange={(event) => setFixDate(event.target.value)} /></label>
          <label className="block"><span className="field-label text-lg">Lý do</span><textarea className="field mt-1 min-h-20 text-lg" value={fixNote} onChange={(event) => setFixNote(event.target.value)} /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="field-label text-lg">Giờ vào</span><input type="time" className="field mt-1 min-h-14 text-lg" value={fixFrom} onChange={(event) => setFixFrom(event.target.value)} /></label>
            <label className="block"><span className="field-label text-lg">Giờ ra</span><input type="time" className="field mt-1 min-h-14 text-lg" value={fixTo} onChange={(event) => setFixTo(event.target.value)} /></label>
          </div>
          <button type="button" className="btn btn-primary min-h-16 w-full text-xl" disabled={busy || closed} onClick={() => void sendClaim("sua_ngay")}>Gửi xin sửa ngày</button>
        </div>
      </div>
      <ClaimList claims={claims} />
      <div className="space-y-3">
        <section className="space-y-3">
          <input type="month" className="field min-h-14 text-lg" value={period} onChange={(event) => {
            const nextPeriod = event.target.value;
            setPeriod(nextPeriod);
            void loadMonth(nextPeriod);
          }} aria-label="Tháng của tôi" />
          {monthBusy ? <p className="text-lg text-slate-500">Đang tải…</p> : month.length === 0 ? <p className="text-lg text-slate-500">Chưa có ngày chấm.</p> : (
            <>
              <div className="phone-table hidden lg:block overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
                <table className="w-full text-left text-base">
                  <thead>
                    <tr className="border-b border-slate-200 text-sm uppercase tracking-wide text-slate-500">
                      <th className="px-3 py-2">Ngày</th>
                      <th className="px-3 py-2">Vào</th>
                      <th className="px-3 py-2">Ra</th>
                      <th className="px-3 py-2">Công</th>
                      <th className="px-3 py-2">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="list-rows">
                    {month.map((row) => (
                      <tr key={`${row.work_date}-${row.start}`} className="border-b border-slate-100">
                        <td className="px-3 py-2 whitespace-nowrap font-semibold text-slate-950" data-label="Ngày">{row.work_date}</td>
                        <td className="px-3 py-2 whitespace-nowrap" data-label="Vào">{row.start || "—"}</td>
                        <td className="px-3 py-2 whitespace-nowrap" data-label="Ra">{row.end || "chưa tan ca"}{row.missing ? " · thiếu chấm" : ""}</td>
                        <td className="px-3 py-2 whitespace-nowrap" data-label="Công">{row.status === "Nửa ngày" ? "Nửa ca" : row.status === "Có mặt" ? "Đủ ca" : row.status}</td>
                        <td className="px-3 py-2 text-slate-600" data-label="Ghi chú">{row.note || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="list-rows space-y-2 lg:hidden">
                {month.map((row) => (
                  <li key={`${row.work_date}-${row.start}`} className="rounded-xl bg-white px-4 py-3 text-lg ring-1 ring-slate-200">
                    <p className="font-semibold text-slate-950">{row.work_date} · {row.status === "Nửa ngày" ? "Nửa ca" : row.status === "Có mặt" ? "Đủ ca" : row.status}</p>
                    <p className="text-slate-600">{row.start || "—"}–{row.end || "chưa tan ca"}{row.missing ? " · thiếu chấm" : ""}</p>
                    {row.note ? <p className="text-slate-600">{row.note}</p> : null}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
      </DeskTabs>
    </div>
  );
}

function ClaimList({ claims }: { claims: { id: string; work_date: string; kind: string; note: string; status: string; hours: number }[] }) {
  return (
    <div className="space-y-2">
      <p className="field-label">Yêu cầu của tôi</p>
      {claims.length ? claims.map((row) => (
        <p key={row.id} className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">{row.work_date} · {row.kind === "lam_them" ? "Làm thêm" : "Sửa ngày"} · {row.status === "cho" ? "Chờ duyệt" : row.status === "nhan" ? "Đã nhận" : "Không nhận"} · {row.note}</p>
      )) : <p className="text-sm text-slate-500">Chưa có yêu cầu tháng này.</p>}
    </div>
  );
}
