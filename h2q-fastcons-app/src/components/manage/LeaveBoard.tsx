"use client";

import { useEffect, useMemo, useState } from "react";
import { getJson, invalidateAfterMutation } from "@/lib/api/cache";
import { askConfirm } from "@/components/ui/ConfirmHost";
import { foldSearch } from "@/lib/construction/supplier-catalog";
import { monthEnd } from "@/lib/construction/month-staff";
import { LEAVE_PARTS, LEAVE_REASONS, LEAVE_STATUS, leaveByDay, leaveNote, leaveTotal, weekRange, type LeaveRow } from "@/lib/construction/leave";

type Row = LeaveRow & { worker_name: string };
type Pack = { requests: Row[]; people: { id: string; name: string }[]; khoiOf: Record<string, string>; holidays: string[]; saturdayHalf?: boolean; today: string };
type Range = "hom_nay" | "tuan_nay" | "tuan_sau";

const RANGES: { id: Range; label: string }[] = [
  { id: "hom_nay", label: "Hôm nay" },
  { id: "tuan_nay", label: "Tuần này" },
  { id: "tuan_sau", label: "Tuần sau" },
];
const WEEKDAY = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

function dayCount(value: number) {
  return String(value).replace(".", ",");
}

function dayLabel(date: string) {
  return `${WEEKDAY[new Date(`${date}T12:00:00Z`).getUTCDay()]} ${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

function spanLabel(row: LeaveRow) {
  return row.date_to !== row.date_from ? `${row.date_from} → ${row.date_to}` : row.date_from;
}

export function LeaveBoard() {
  const [pack, setPack] = useState<Pack | null>(null);
  const [range, setRange] = useState<Range>("hom_nay");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [sundays, setSundays] = useState<Record<string, string>>({});
  const [who, setWho] = useState("");
  const [whoQuery, setWhoQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [part, setPart] = useState("ca_ngay");
  const [reason, setReason] = useState("phep_nam");
  const [note, setNote] = useState("");
  const [sunday, setSunday] = useState("");
  const [pane, setPane] = useState<"lich" | "cho" | "nhap" | "nhan">("lich");

  async function load(force = false) {
    const entry = await getJson("/api/attendance/leave", force);
    const body = (entry.body || {}) as Pack & { message?: string };
    if (!entry.ok) {
      setMessage(body.message || "Không tải được đơn nghỉ.");
      return;
    }
    setPack(body);
    setFrom((current) => current || body.today);
    setTo((current) => current || body.today);
  }

  useEffect(() => {
    const boot = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(boot);
  }, []);

  const today = pack?.today || "";
  const rows = useMemo(() => pack?.requests || [], [pack]);
  const span = today ? weekRange(today, range) : null;
  const days = span ? leaveByDay(rows, span.from, span.to) : [];
  const pending = rows.filter((row) => row.status === "cho");
  const period = today.slice(0, 7);
  const taken = period ? rows.filter((row) => row.status === "nhan" && row.date_from <= monthEnd(period) && row.date_to >= `${period}-01`) : [];
  const optsFor = (workerId: string) => ({ khoi: pack?.khoiOf[workerId], holidays: pack?.holidays || [], saturdayHalf: pack?.saturdayHalf });
  const opts = (row: LeaveRow) => optsFor(row.worker_id);
  const enterTotal = leaveTotal({ date_from: from, date_to: to || from, part: from === to ? part : "ca_ngay" }, optsFor(who));
  const matches = useMemo(() => {
    const needle = foldSearch(whoQuery);
    const people = pack?.people || [];
    return (needle ? people.filter((person) => foldSearch(person.name).includes(needle)) : people).slice(0, 6);
  }, [whoQuery, pack]);
  const picked = pack?.people.find((person) => person.id === who) || null;
  const single = from === to;

  async function post(payload: Record<string, unknown>, done: string) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/attendance/leave", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(body.message || "Không lưu được đơn nghỉ.");
        return false;
      }
      setMessage(done);
      invalidateAfterMutation("/api/attendance/leave");
      invalidateAfterMutation("/api/attendance/month");
      await load(true);
      return true;
    } catch {
      setMessage("Không lưu được đơn nghỉ.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function refuse(row: Row) {
    const why = window.prompt("Lý do không nhận") || "";
    if (!why.trim()) return;
    await post({ action: "duyet", id: row.id, status: "khong", review_note: why }, "Đã trả lại đơn nghỉ.");
  }

  async function cancel(row: Row) {
    if (!(await askConfirm(`Hủy đơn nghỉ của ${row.worker_name} (${spanLabel(row)})?`))) return;
    await post({ action: "huy", id: row.id }, "Đã hủy đơn nghỉ.");
  }

  async function enter() {
    const ok = await post({
      action: "nhap_ho",
      worker_id: who,
      date_from: from,
      date_to: to,
      part: single ? part : "ca_ngay",
      reason,
      note,
      sunday_date: reason === "nghi_bu" ? sunday : "",
    }, "Đã ghi đơn nghỉ.");
    if (ok) {
      setNote("");
      setSunday("");
    }
  }

  return (
    <div className="space-y-4">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      <div className="clock-tabs">
        <button type="button" className={pane === "lich" ? "clock-tab is-on" : "clock-tab"} onClick={() => setPane("lich")}>Lịch nghỉ</button>
        <button type="button" className={pane === "cho" ? "clock-tab is-on" : "clock-tab"} onClick={() => setPane("cho")}>Chờ duyệt</button>
        <button type="button" className={pane === "nhap" ? "clock-tab is-on" : "clock-tab"} onClick={() => setPane("nhap")}>Nhập hộ</button>
        <button type="button" className={pane === "nhan" ? "clock-tab is-on" : "clock-tab"} onClick={() => setPane("nhan")}>Đã nhận</button>
      </div>

      {pane === "lich" ? <section className="space-y-2">
        <div className="phone-chips flex flex-wrap gap-2">
          {RANGES.map((item) => (
            <button key={item.id} type="button" aria-pressed={range === item.id} className={`btn min-h-12 ${range === item.id ? "btn-primary" : "btn-secondary"}`} onClick={() => setRange(item.id)}>{item.label}</button>
          ))}
        </div>
        {!pack ? <p className="text-sm text-slate-500">Đang tải…</p> : days.length === 0 ? (
          <p className="rounded-2xl bg-white px-4 py-3 text-sm text-slate-600 ring-1 ring-slate-200">{range === "hom_nay" ? "Hôm nay không ai nghỉ." : "Không ai đăng ký nghỉ trong khoảng này."}</p>
        ) : (
          <div className="space-y-2">
            {days.map((day) => (
              <section key={day.date} className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
                <h3 className="border-b border-slate-100 px-3 py-2 text-sm font-semibold text-[#9A3412]">{dayLabel(day.date)} · {new Set(day.rows.map((row) => row.worker_id)).size} người</h3>
                <ul>
                  {day.rows.map((row) => (
                    <li key={row.id} className="border-b border-slate-100 px-3 py-2 text-sm last:border-0">
                      <span className="font-semibold text-slate-950">{row.worker_name}</span>
                      <span className="text-slate-600"> · {leaveNote(row.reason, row.part)}</span>
                      {row.status === "cho" ? <span className="font-semibold text-amber-700"> · Chờ duyệt</span> : null}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section> : null}

      {pane === "cho" ? <section className="space-y-2">
        <h2 className="section-title">Chờ duyệt · {pending.length}</h2>
        {pending.length === 0 ? <p className="text-sm text-slate-500">Không còn đơn nghỉ chờ duyệt.</p> : (
          <ul className="space-y-2">
            {pending.map((row) => (
              <li key={row.id} className="space-y-2 rounded-2xl bg-white px-3 py-3 text-sm ring-1 ring-slate-200">
                <p className="font-semibold text-slate-950">{row.worker_name} · {spanLabel(row)}</p>
                <p className="text-slate-700">{leaveNote(row.reason, row.part)} · {dayCount(leaveTotal(row, opts(row)))} ngày làm việc</p>
                {row.note ? <p className="text-slate-600">{row.note}</p> : null}
                {row.reason === "nghi_bu" ? (
                  <label className="block">
                    <span className="field-label">Chủ nhật đã làm</span>
                    <input type="date" className="field mt-1" value={sundays[row.id] || ""} onChange={(event) => setSundays((current) => ({ ...current, [row.id]: event.target.value }))} aria-label="Chủ nhật đã làm" />
                  </label>
                ) : null}
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy} onClick={() => void post({ action: "duyet", id: row.id, status: "nhan", sunday_date: sundays[row.id] || "" }, "Đã nhận đơn nghỉ.")}>Nhận</button>
                  <button type="button" className="btn btn-secondary min-h-12 w-full" disabled={busy} onClick={() => void refuse(row)}>Không nhận</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section> : null}

      {pane === "nhap" ? <section className="space-y-3 rounded-2xl bg-white px-3 py-3 ring-1 ring-slate-200">
        <h2 className="section-title">Nhập hộ</h2>
        <p className="text-sm text-slate-600">Ghi đơn cho người không tự gửi được. Lưu là nhận luôn.</p>
        {picked ? (
          <button type="button" className="flex min-h-12 w-full items-center justify-between rounded-xl bg-slate-50 px-3 text-left ring-1 ring-slate-200" onClick={() => setWho("")}>
            <span className="font-semibold text-slate-950">{picked.name}</span>
            <span className="text-sm font-semibold text-[#9A3412]">Đổi người</span>
          </button>
        ) : (
          <div className="space-y-2">
            <input className="field min-h-12 text-base" value={whoQuery} onChange={(event) => setWhoQuery(event.target.value)} placeholder="Gõ tên người nghỉ" aria-label="Tìm người nghỉ" />
            <div className="grid gap-2 sm:grid-cols-2">
              {matches.map((person) => (
                <button key={person.id} type="button" className="btn btn-secondary min-h-12 w-full justify-start" onClick={() => setWho(person.id)}>{person.name}</button>
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="field-label">Từ ngày</span>
            <input type="date" className="field mt-1" value={from} onChange={(event) => {
              setFrom(event.target.value);
              if (!to || to < event.target.value || reason === "nghi_bu") setTo(event.target.value);
            }} />
          </label>
          <label className="block">
            <span className="field-label">Đến ngày</span>
            <input type="date" className="field mt-1" value={to} min={from} disabled={reason === "nghi_bu"} onChange={(event) => setTo(event.target.value)} />
          </label>
        </div>
        {single && reason !== "nghi_bu" ? (
          <div className="phone-chips flex flex-wrap gap-2">
            {LEAVE_PARTS.map((item) => (
              <button key={item.id} type="button" aria-pressed={part === item.id} className={`btn min-h-12 ${part === item.id ? "btn-primary" : "btn-secondary"}`} onClick={() => setPart(item.id)}>{item.label}</button>
            ))}
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {LEAVE_REASONS.map((item) => (
            <button key={item.id} type="button" aria-pressed={reason === item.id} className={`btn min-h-12 ${reason === item.id ? "btn-primary" : "btn-secondary"}`} onClick={() => {
              setReason(item.id);
              if (item.id === "nghi_bu") {
                setTo(from);
                setPart("ca_ngay");
              }
            }}>{item.label}</button>
          ))}
        </div>
        {reason === "nghi_bu" ? (
          <label className="block">
            <span className="field-label">Chủ nhật đã làm</span>
            <input type="date" className="field mt-1" value={sunday} onChange={(event) => setSunday(event.target.value)} />
          </label>
        ) : null}
        <label className="block">
          <span className="field-label">Ghi chú</span>
          <textarea className="field mt-1 min-h-16" value={note} onChange={(event) => setNote(event.target.value)} aria-label="Ghi chú nhập hộ" />
        </label>
        <p className="text-sm font-semibold text-[#9A3412]">
          {enterTotal > 0 ? `Nghỉ ${dayCount(enterTotal)} ngày làm việc` : "Ngày đã chọn không phải ngày làm việc."}
        </p>
        <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy || !who || enterTotal <= 0} onClick={() => void enter()}>Lưu đơn nghỉ</button>
      </section> : null}

      {pane === "nhan" ? <section className="space-y-2">
        <h2 className="section-title">Đã nhận tháng này · {taken.length}</h2>
        {taken.length === 0 ? <p className="text-sm text-slate-500">Chưa có đơn nghỉ đã nhận trong tháng.</p> : (
          <ul className="space-y-2">
            {taken.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-slate-950">{row.worker_name} · {spanLabel(row)}</span>
                  <span className="block text-slate-600">{leaveNote(row.reason, row.part)} · {dayCount(leaveTotal(row, opts(row)))} ngày · {LEAVE_STATUS[row.status]}</span>
                </span>
                <button type="button" className="btn btn-secondary min-h-12" disabled={busy} onClick={() => void cancel(row)}>Hủy đơn</button>
              </li>
            ))}
          </ul>
        )}
      </section> : null}
    </div>
  );
}
