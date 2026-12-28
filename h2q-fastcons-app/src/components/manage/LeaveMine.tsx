"use client";

import { useEffect, useMemo, useState } from "react";
import { getJson, invalidateAfterMutation } from "@/lib/api/cache";
import { askConfirm } from "@/components/ui/ConfirmHost";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { LEAVE_PARTS, LEAVE_REASONS, LEAVE_STATUS, leaveNote, leaveTotal, type LeaveRow } from "@/lib/construction/leave";

type Pack = { requests: LeaveRow[]; khoi: string; holidays: string[]; saturdayHalf?: boolean };

function dayCount(value: number) {
  return String(value).replace(".", ",");
}

export function LeaveMine() {
  const today = todayInHoChiMinh();
  const [pack, setPack] = useState<Pack | null>(null);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [part, setPart] = useState("ca_ngay");
  const [reason, setReason] = useState("phep_nam");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function load(force = false) {
    const entry = await getJson("/api/attendance/leave?mine=1", force);
    const body = (entry.body || {}) as Pack & { message?: string };
    if (!entry.ok) {
      setMessage(body.message || "Không tải được đơn nghỉ.");
      return;
    }
    setPack(body);
  }

  useEffect(() => {
    const boot = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(boot);
  }, []);

  const single = from === to;
  const dayOpts = useMemo(() => ({ khoi: pack?.khoi, holidays: pack?.holidays || [], saturdayHalf: pack?.saturdayHalf }), [pack]);
  const total = useMemo(
    () => leaveTotal({ date_from: from, date_to: to || from, part: single ? part : "ca_ngay" }, dayOpts),
    [from, to, part, single, dayOpts],
  );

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
      await load(true);
      return true;
    } catch {
      setMessage("Không lưu được đơn nghỉ.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    const ok = await post({ action: "gui", date_from: from, date_to: to, part: single ? part : "ca_ngay", reason, note }, "Đã gửi đơn nghỉ. Đang chờ duyệt.");
    if (ok) {
      setNote("");
      setOpen(false);
    }
  }

  async function cancel(row: LeaveRow) {
    if (!(await askConfirm(`Hủy đơn nghỉ ${row.date_from}${row.date_to !== row.date_from ? ` đến ${row.date_to}` : ""}?`))) return;
    await post({ action: "huy", id: row.id }, "Đã hủy đơn nghỉ.");
  }

  return (
    <div className="space-y-3">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-lg text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {open ? (
        <section className="space-y-3 rounded-2xl bg-white px-4 py-4 ring-1 ring-slate-200">
          <p className="text-xl font-semibold text-slate-950">Xin nghỉ</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="field-label">Từ ngày</span>
              <input type="date" className="field mt-1 min-h-12 text-lg" value={from} onChange={(event) => {
                setFrom(event.target.value);
                if (!to || to < event.target.value || reason === "nghi_bu") setTo(event.target.value);
              }} />
            </label>
            <label className="block">
              <span className="field-label">Đến ngày</span>
              <input type="date" className="field mt-1 min-h-12 text-lg" value={to} min={from} disabled={reason === "nghi_bu"} onChange={(event) => setTo(event.target.value)} />
            </label>
          </div>
          {single && reason !== "nghi_bu" ? (
            <div className="phone-chips flex flex-wrap gap-2">
              {LEAVE_PARTS.map((item) => (
                <button key={item.id} type="button" aria-pressed={part === item.id} className={`btn min-h-12 ${part === item.id ? "btn-primary" : "btn-secondary"}`} onClick={() => setPart(item.id)}>{item.label}</button>
              ))}
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
          {reason === "nghi_bu" ? <p className="text-base text-slate-600">Nghỉ bù gửi từng ngày. Người duyệt gắn với Chủ nhật bạn đã làm.</p> : null}
          <label className="block">
            <span className="field-label">Ghi chú</span>
            <textarea className="field mt-1 min-h-20 text-lg" value={note} onChange={(event) => setNote(event.target.value)} aria-label="Ghi chú đơn nghỉ" />
          </label>
          <p className="text-lg font-semibold text-[#9A3412]">{total > 0 ? `Nghỉ ${dayCount(total)} ngày làm việc` : "Ngày đã chọn không phải ngày làm việc."}</p>
          <button type="button" className="btn btn-primary min-h-14 w-full text-xl" disabled={busy || total <= 0} onClick={() => void send()}>Gửi đơn nghỉ</button>
          <button type="button" className="btn btn-secondary min-h-12 w-full text-lg" disabled={busy} onClick={() => setOpen(false)}>Quay lại</button>
        </section>
      ) : (
        <button type="button" className="btn btn-primary min-h-16 w-full text-xl" onClick={() => { setFrom(today); setTo(today); setPart("ca_ngay"); setOpen(true); }}>Xin nghỉ</button>
      )}
      <section className="space-y-2">
        <h3 className="text-base font-semibold text-[#9A3412]">Đơn nghỉ của tôi</h3>
        {!pack ? <p className="text-lg text-slate-500">Đang tải…</p> : pack.requests.length === 0 ? <p className="text-lg text-slate-500">Chưa có đơn nghỉ.</p> : (
          <ul className="list-rows space-y-2">
            {pack.requests.map((row) => (
              <li key={row.id} className="space-y-1 rounded-xl bg-white px-4 py-3 text-base ring-1 ring-slate-200">
                <p className="font-semibold text-slate-950">{row.date_from}{row.date_to !== row.date_from ? ` → ${row.date_to}` : ""}</p>
                <p className="text-slate-700">{leaveNote(row.reason, row.part)} · {dayCount(leaveTotal(row, dayOpts))} ngày</p>
                {row.note ? <p className="text-slate-600">{row.note}</p> : null}
                <p className={row.status === "nhan" ? "font-semibold text-emerald-700" : row.status === "khong" ? "font-semibold text-red-700" : "text-slate-600"}>
                  {LEAVE_STATUS[row.status] || row.status}{row.review_note ? ` · ${row.review_note}` : ""}
                </p>
                {row.status === "cho" ? (
                  <button type="button" className="btn btn-secondary min-h-12 w-full" disabled={busy} onClick={() => void cancel(row)}>Hủy</button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
