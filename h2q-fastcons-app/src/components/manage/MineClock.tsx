"use client";

import { useEffect, useMemo, useState } from "react";
import { clockAction, clockCheer, clockNowHoChiMinh, noteOffered, noteRequired, otAction } from "@/lib/construction/staff-clock";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { foldSearch } from "@/lib/construction/supplier-catalog";
import { useGeolocation } from "@/hooks/useGeolocation";

type Site = { id: string; name: string; project_id?: string; project_code?: string };
type Punch = { id: string; kind: string; at: string; review: string; note?: string; project_id?: string; customer_id?: string };
type MonthDay = { work_date: string; start: string; end: string; status: string; note: string; missing: boolean };

const LABELS: Record<string, string> = {
  vao: "Vào ca",
  tan: "Tan ca",
  tang_ca_vao: "Tăng ca vào",
  tang_ca_ra: "Kết thúc tăng ca",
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
  const [fullName, setFullName] = useState("");
  const [pendingKind, setPendingKind] = useState("");

  const picked = sites.find((site) => site.id === customerId);
  const sitePunches = punches.filter((row) => {
    if (!picked) return true;
    if (row.customer_id) return row.customer_id === picked.id;
    return !picked.project_id || row.project_id === picked.project_id;
  });
  const done = sitePunches.map((row) => row.kind);
  const main = clockAction(done);
  const extra = otAction(done);
  const shown = useMemo(() => {
    const needle = foldSearch(query);
    if (!needle) return sites;
    return sites.filter((site) => foldSearch(site.name).includes(needle));
  }, [query, sites]);
  const choosing = picking || !picked;
  const askNote = main === "tan" && noteOffered(now);

  async function load(nextPeriod = period) {
    const response = await fetch(`/api/attendance/mine?period=${encodeURIComponent(nextPeriod)}`, { credentials: "include" });
    const body = await response.json();
    if (!response.ok) {
      setMessage(body.message || "Không tải được chấm công.");
      return;
    }
    const list = (body.sites || []) as Site[];
    setSites(list);
    setPunches(body.punches || []);
    setClosed(Boolean(body.closed));
    setOtMinutes(Number(body.otMinutes) || 0);
    setMonth((body.month || []) as MonthDay[]);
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

  useEffect(() => {
    void load(period);
    void capture(true);
    const timer = window.setInterval(() => setNow(clockNowHoChiMinh()), 1_000);
    return () => window.clearInterval(timer);
  }, [capture, period]);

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
    if (kind === "tan" && noteRequired(now) && !note.trim()) {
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
    if (kind === "tan" && noteRequired(now) && !note.trim()) {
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
    await load(period);
  }

  return (
    <div className="space-y-3">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {closed ? <p className="rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-700">Tháng này đã chốt.</p> : null}
      <div className="rounded-2xl bg-white px-4 py-4 text-center ring-1 ring-slate-200">
        <p className="text-sm text-slate-500">Giờ hiện tại</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight text-slate-950">{now}</p>
      </div>
      {choosing ? (
        <section className="space-y-2">
          <p className="field-label">Chọn khách hàng</p>
          {sites.length > 5 ? (
            <input className="field min-h-12 text-base" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm khách hàng" aria-label="Tìm khách hàng" />
          ) : null}
          {sites.length === 0 ? <p className="text-sm text-slate-600">Chưa có khách hàng để chấm. Nhờ quản lý giao công trình.</p> : null}
          <div className="grid gap-2">
            {shown.map((site) => (
              <button
                key={site.id}
                type="button"
                aria-pressed={customerId === site.id}
                onClick={() => choose(site.id)}
                className={`min-h-14 rounded-2xl px-4 py-3 text-left ring-1 ${customerId === site.id ? "bg-[#EA580C] font-semibold text-[#111111] ring-[#EA580C]" : "bg-white text-slate-900 ring-slate-200"}`}
              >
                <span className="block text-base">{site.name}</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <button type="button" onClick={() => setPicking(true)} className="flex min-h-14 w-full items-center justify-between rounded-2xl bg-white px-4 text-left ring-1 ring-slate-200">
          <span>
            <span className="block text-xs text-slate-500">Khách hàng</span>
            <span className="block text-base font-semibold text-slate-950">{picked?.name}</span>
          </span>
          <span className="text-sm font-semibold text-[#9A3412]">Đổi khách hàng</span>
        </button>
      )}
      {!choosing ? (
        <>
          <p className="text-sm text-slate-600">
            {gpsLoading ? "Đang lấy vị trí…" : fix ? "Sẵn sàng chấm." : "Bấm chấm để lấy vị trí."}
            {gpsError ? ` ${gpsError}` : ""}
          </p>
          {askNote ? (
            <label className="block">
              <span className="field-label">Ghi chú tan ca{noteRequired(now) ? " (bắt buộc)" : ""}</span>
              <textarea className="field mt-1 min-h-20 text-base" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Việc nhà, việc gấp hoặc lý do về sớm" aria-label="Ghi chú tan ca" />
            </label>
          ) : null}
          {pendingKind ? (
            <div className="space-y-3 rounded-2xl bg-[#FFF7ED] px-4 py-4 ring-1 ring-orange-200">
              <p className="text-sm text-slate-500">{LABELS[pendingKind]} · {now}{picked?.name ? ` · ${picked.name}` : ""}</p>
              <p className="text-base font-semibold text-slate-950">{clockCheer(pendingKind, fullName, now)}</p>
              <button type="button" disabled={busy || closed} onClick={() => void punch(pendingKind)} className="btn btn-primary min-h-16 w-full text-xl">
                {busy ? (gpsLoading ? "Đang lấy vị trí…" : "Đang chấm…") : "Xác nhận"}
              </button>
              <button type="button" disabled={busy} onClick={() => setPendingKind("")} className="btn btn-secondary min-h-12 w-full">
                Quay lại
              </button>
            </div>
          ) : main ? (
            <button type="button" disabled={busy || closed} onClick={() => askPunch(main)} className="btn btn-primary min-h-16 w-full text-xl">
              {LABELS[main]}
            </button>
          ) : (
            <p className="rounded-2xl bg-[#FFF7ED] px-4 py-3 text-sm text-[#9A3412]">Đã tan ca hôm nay.</p>
          )}
          {!pendingKind && extra ? (
            <button type="button" disabled={busy || closed} onClick={() => askPunch(extra)} className="btn btn-secondary min-h-12 w-full">
              {LABELS[extra]}
            </button>
          ) : null}
        </>
      ) : null}
      {sitePunches.length ? (
        <button type="button" className="btn btn-secondary min-h-12 w-full" onClick={() => setShowLog((open) => !open)}>
          {showLog ? "Ẩn lần chấm hôm nay" : `Hôm nay đã chấm ${sitePunches.length} lần`}
        </button>
      ) : null}
      {showLog ? (
        <ul className="list-rows space-y-2">
          {sitePunches.map((row) => (
            <li key={row.id} className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
              <b>{LABELS[row.kind] || row.kind}</b> · {row.at}
              {row.review === "phu_quyet" ? " · Phủ quyết" : ""}
              {row.note ? ` · ${row.note}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
      {otMinutes > 0 ? <p className="text-sm text-slate-700">Tăng ca hôm nay: {Math.round((otMinutes / 60) * 10) / 10} giờ</p> : null}
      <section className="space-y-2">
        <p className="field-label">Tháng của tôi</p>
        <input type="month" className="field min-h-12" value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Tháng của tôi" />
        {month.length === 0 ? <p className="text-sm text-slate-500">Tháng này chưa có ngày chấm.</p> : (
          <>
            <div className="phone-table hidden lg:block overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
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
                <li key={`${row.work_date}-${row.start}`} className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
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
  );
}
