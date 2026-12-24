"use client";

import { useEffect, useState } from "react";
import { clockAction, clockNowHoChiMinh, otAction } from "@/lib/construction/staff-clock";
import { useGeolocation } from "@/hooks/useGeolocation";

type Site = { id: string; code: string; name: string };
type Punch = { id: string; kind: string; at: string; review: string };

const LABELS: Record<string, string> = {
  vao: "Vào ca",
  tan: "Tan ca",
  tang_ca_vao: "Tăng ca vào",
  tang_ca_ra: "Kết thúc tăng ca",
};

const STORE = "h2q-clock-site";

export function MineClock() {
  const { fix, loading: gpsLoading, error: gpsError, capture } = useGeolocation();
  const [sites, setSites] = useState<Site[]>([]);
  const [project, setProject] = useState("");
  const [punches, setPunches] = useState<Punch[]>([]);
  const [closed, setClosed] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [otMinutes, setOtMinutes] = useState(0);
  const [now, setNow] = useState(clockNowHoChiMinh());

  const done = punches.map((row) => row.kind);
  const main = clockAction(done);
  const extra = otAction(done);

  async function load() {
    const response = await fetch("/api/attendance/mine", { credentials: "include" });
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
    setMessage(body.sql || "");
    const saved = typeof window === "undefined" ? "" : window.localStorage.getItem(STORE) || "";
    setProject((current) => {
      if (current && list.some((site) => site.code === current)) return current;
      if (saved && list.some((site) => site.code === saved)) return saved;
      return list[0]?.code || "";
    });
  }

  useEffect(() => {
    void load();
    void capture(true);
    const timer = window.setInterval(() => setNow(clockNowHoChiMinh()), 1_000);
    return () => window.clearInterval(timer);
  }, [capture]);

  function choose(code: string) {
    setProject(code);
    window.localStorage.setItem(STORE, code);
  }

  async function punch(kind: string) {
    if (!project) {
      setMessage(sites.length ? "Chọn nhà máy hoặc công trình." : "Bạn chưa được giao nhà máy nào.");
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
        project_code: project,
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
    setMessage("");
    await load();
  }

  return (
    <div className="space-y-3">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {closed ? <p className="rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-700">Tháng này đã chốt.</p> : null}
      <div className="rounded-2xl bg-white px-4 py-5 text-center ring-1 ring-slate-200">
        <p className="text-sm text-slate-500">Giờ hiện tại</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight text-slate-950">{now}</p>
      </div>
      <label className="block">
        <span className="field-label">Nhà máy / công trình</span>
        <select className="field mt-1 min-h-12" value={project} onChange={(event) => choose(event.target.value)}>
          <option value="">{sites.length ? "Chọn nơi làm việc" : "Chưa được giao nhà máy"}</option>
          {sites.map((site) => (
            <option key={site.id} value={site.code}>{site.name}</option>
          ))}
        </select>
      </label>
      <p className="text-sm text-slate-600">
        {gpsLoading ? "Đang lấy vị trí…" : fix ? "Sẵn sàng chấm. Máy đã lấy vị trí." : "Chưa có vị trí. Bấm chấm để lấy lại."}
        {gpsError ? ` ${gpsError}` : ""}
      </p>
      {main ? (
        <button type="button" disabled={busy || closed} onClick={() => void punch(main)} className="btn btn-primary min-h-14 w-full text-lg">
          {busy ? (gpsLoading ? "Đang lấy vị trí…" : "Đang chấm…") : LABELS[main]}
        </button>
      ) : (
        <p className="rounded-2xl bg-[#FFF7ED] px-4 py-3 text-sm text-[#9A3412]">Đã tan ca hôm nay.</p>
      )}
      {extra ? (
        <button type="button" disabled={busy || closed} onClick={() => void punch(extra)} className="btn btn-secondary min-h-12 w-full">
          {LABELS[extra]}
        </button>
      ) : null}
      <ul className="list-rows space-y-2">
        {punches.map((row) => (
          <li key={row.id} className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
            <b>{LABELS[row.kind] || row.kind}</b> · {row.at}
            {row.review === "phu_quyet" ? " · Phủ quyết" : ""}
          </li>
        ))}
      </ul>
      {otMinutes > 0 ? <p className="text-sm text-slate-700">Tăng ca hôm nay: {Math.round((otMinutes / 60) * 10) / 10} giờ</p> : null}
    </div>
  );
}
