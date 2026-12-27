"use client";

import { FormEvent, useEffect, useState, type ReactNode } from "react";
import { defaultPaySetup, type PaySetup } from "@/lib/construction/pay-setup";
import { getJson, invalidateAfterMutation } from "@/lib/api/cache";

const field = "field text-sm";
const SECTIONS = [
  ["ca", "Ca"],
  ["cong", "Công"],
  ["them", "Làm thêm"],
  ["bhxh", "BHXH"],
  ["thue", "Thuế"],
  ["le", "Lễ"],
] as const;

export function PaySetupBoard() {
  const [setup, setSetup] = useState<PaySetup>(defaultPaySetup());
  const [holidays, setHolidays] = useState<{ holiday_on: string; title: string }[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState("");
  const [title, setTitle] = useState("Ngày lễ");
  const [open, setOpen] = useState<(typeof SECTIONS)[number][0] | "">("");

  async function load(force = false) {
    const entry = await getJson("/api/pay-setup", force);
    const body = (entry.body || {}) as { message?: string; setup?: PaySetup; holidays?: { holiday_on: string; title: string }[]; canEdit?: boolean; sql?: string };
    if (!entry.ok) {
      setMessage(body.message || "Không tải được cài đặt.");
      return;
    }
    setSetup(body.setup || defaultPaySetup());
    setHolidays(body.holidays || []);
    setCanEdit(Boolean(body.canEdit));
    setMessage(body.sql || "");
  }

  useEffect(() => {
    const boot = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(boot);
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!canEdit) return;
    setBusy(true);
    const response = await fetch("/api/pay-setup", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(setup),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không lưu được.");
      return;
    }
    setMessage("Đã lưu cài đặt.");
    invalidateAfterMutation("/api/pay-setup");
    await load(true);
  }

  function num(key: keyof PaySetup, label: string, step = "1") {
    return (
      <label className="block">
        <span className="field-label">{label}</span>
        <input className={`${field} mt-1`} type="number" step={step} value={Number(setup[key]) || 0} disabled={!canEdit} onChange={(event) => setSetup({ ...setup, [key]: Number(event.target.value) })} />
      </label>
    );
  }

  const hint: Record<(typeof SECTIONS)[number][0], string> = {
    ca: `${setup.startAt} · nửa buổi ${setup.morningEnd} · đủ ca ${setup.fullLeave}`,
    cong: `${setup.standardDays} ngày · ${setup.hoursPerDay} giờ · thử việc ${setup.probationDays} ngày`,
    them: setup.otPolicy === "STATUTORY" ? "Theo luật" : setup.otPolicy === "CUSTOM" ? "Mức riêng" : "Mức thường",
    bhxh: `${Math.round(setup.bhxhWorker * 1000) / 10}% · sàn ${new Intl.NumberFormat("vi-VN").format(setup.bhxhFloor)}`,
    thue: `Bản thân ${new Intl.NumberFormat("vi-VN").format(setup.selfDeduct)}`,
    le: `${holidays.length} ngày`,
  };

  return (
    <form className="space-y-3" onSubmit={(event) => void save(event)}>
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
        {SECTIONS.map(([id, label]) => (
          <button key={id} type="button" className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-slate-100 px-3 py-2 text-left last:border-0" onClick={() => setOpen(id)}>
            <span>
              <span className="block font-semibold text-slate-900">{label}</span>
              <span className="block text-xs text-slate-500">{hint[id]}</span>
            </span>
            <span className="text-xs font-semibold text-[#9A3412]">Mở</span>
          </button>
        ))}
      </section>
      {open ? (
        <Sheet title={SECTIONS.find(([id]) => id === open)?.[1] || "Cài đặt"} onClose={() => setOpen("")}>
          {open === "ca" ? (
            <div className="grid gap-3 lg:grid-cols-2">
              <label className="block"><span className="field-label">Giờ vào chuẩn</span><input className={`${field} mt-1`} type="time" value={setup.startAt} disabled={!canEdit} onChange={(event) => setSetup({ ...setup, startAt: event.target.value })} /></label>
              <label className="block"><span className="field-label">Nửa buổi</span><input className={`${field} mt-1`} type="time" value={setup.morningEnd} disabled={!canEdit} onChange={(event) => setSetup({ ...setup, morningEnd: event.target.value })} /></label>
              <label className="block"><span className="field-label">Đủ ca</span><input className={`${field} mt-1`} type="time" value={setup.fullLeave} disabled={!canEdit} onChange={(event) => setSetup({ ...setup, fullLeave: event.target.value })} /></label>
              <label className="block"><span className="field-label">Vắng muộn</span><input className={`${field} mt-1`} type="time" value={setup.lateAbsent} disabled={!canEdit} onChange={(event) => setSetup({ ...setup, lateAbsent: event.target.value })} /></label>
              {num("minStay", "Ở lại tối thiểu (phút)")}
            </div>
          ) : null}
          {open === "cong" ? (
            <div className="grid gap-3 lg:grid-cols-2">
              <label className="block">
                <span className="field-label">Ngày công chuẩn</span>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {[25, 26].map((days) => (
                    <button key={days} type="button" disabled={!canEdit} className={`btn min-h-11 ${setup.standardDays === days ? "btn-primary" : "btn-secondary"}`} onClick={() => setSetup({ ...setup, standardDays: days })}>{days}</button>
                  ))}
                </div>
              </label>
              {num("hoursPerDay", "Giờ một ngày")}
              <label className="flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200">
                <input type="checkbox" className="size-4" checked={setup.officeSaturdayHalf} disabled={!canEdit} onChange={(event) => setSetup({ ...setup, officeSaturdayHalf: event.target.checked })} />
                Văn phòng thứ 7 nửa buổi
              </label>
              {num("probationDays", "Ngày thử việc")}
            </div>
          ) : null}
          {open === "them" ? (
            <div className="grid gap-3 lg:grid-cols-2">
              <label className="block lg:col-span-2">
                <span className="field-label">Chế độ</span>
                <div className="mt-1 grid grid-cols-3 gap-2">
                  {([["STATUTORY", "Theo luật"], ["NORMAL", "Mức thường"], ["CUSTOM", "Mức riêng"]] as const).map(([id, label]) => (
                    <button key={id} type="button" disabled={!canEdit} className={`btn min-h-11 ${setup.otPolicy === id ? "btn-primary" : "btn-secondary"}`} onClick={() => setSetup({ ...setup, otPolicy: id })}>{label}</button>
                  ))}
                </div>
              </label>
              <label className="block lg:col-span-2">
                <span className="field-label">Nền đơn giá</span>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {([["P1_ONLY", "P1"], ["P1_PLUS_P3", "P1+P3"], ["FULL_GROSS", "Gross"], ["CUSTOM_FIXED", "Khoán"]] as const).map(([id, label]) => (
                    <button key={id} type="button" disabled={!canEdit} className={`btn min-h-11 ${setup.otBase === id ? "btn-primary" : "btn-secondary"}`} onClick={() => setSetup({ ...setup, otBase: id })}>{label}</button>
                  ))}
                </div>
              </label>
              {num("kWd", "Hệ số ngày thường", "0.1")}
              {num("kWe", "Hệ số Chủ nhật", "0.1")}
              {num("kHl", "Hệ số lễ", "0.1")}
              {num("nightRate", "Hệ số đêm", "0.1")}
              {num("customHourRate", "Đơn giá giờ khoán")}
              {num("customDayRate", "Đơn giá ngày khoán")}
              {num("mealCap", "Trần ăn ca")}
              {num("field1", "Lưu động mức 1")}
              {num("field2", "Lưu động mức 2")}
              {num("field3", "Lưu động mức 3")}
              <label className="flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200 lg:col-span-2">
                <input type="checkbox" className="size-4" checked={setup.fieldOnExtra} disabled={!canEdit} onChange={(event) => setSetup({ ...setup, fieldOnExtra: event.target.checked })} />
                Lưu động ngày làm thêm
              </label>
            </div>
          ) : null}
          {open === "bhxh" ? (
            <div className="grid gap-3">
              {num("bhxhWorker", "BHXH người lao động", "0.001")}
              {num("bhxhCompany", "BHXH công ty", "0.001")}
              {num("bhxhFloor", "Sàn BHXH")}
            </div>
          ) : null}
          {open === "thue" ? (
            <div className="grid gap-3 lg:grid-cols-2">
              {num("selfDeduct", "Giảm trừ bản thân")}
              {num("dependentDeduct", "Người phụ thuộc")}
              <div className="lg:col-span-2">
                <p className="field-label">Biểu thuế</p>
                <div className="mt-1 grid gap-2 lg:grid-cols-5">
                  {setup.taxBrackets.map((row, index) => (
                    <label key={index} className="block rounded-xl bg-white p-2 ring-1 ring-slate-200">
                      <span className="text-xs text-slate-500">Bậc {index + 1}</span>
                      <input className={`${field} mt-1`} type="number" step="0.01" value={row.rate} disabled={!canEdit} onChange={(event) => {
                        const taxBrackets = setup.taxBrackets.map((item, at) => at === index ? { ...item, rate: Number(event.target.value) } : item);
                        setSetup({ ...setup, taxBrackets });
                      }} />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
          {open === "le" ? (
            <div className="space-y-3">
              <div className="grid gap-2 lg:grid-cols-[1fr_1fr_auto]">
                <input className={field} type="date" value={day} onChange={(event) => setDay(event.target.value)} aria-label="Ngày lễ" />
                <input className={field} value={title} onChange={(event) => setTitle(event.target.value)} aria-label="Tên ngày lễ" />
                <button type="button" className="btn btn-secondary min-h-11" disabled={!canEdit || busy} onClick={() => {
                  void fetch("/api/pay-setup", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "holiday", holiday_on: day, title }) }).then(async (response) => {
                    const body = await response.json().catch(() => ({})) as { message?: string };
                    if (!response.ok) {
                      setMessage(body.message || "Không lưu được ngày lễ.");
                      return;
                    }
                    invalidateAfterMutation("/api/pay-setup");
                    return load(true);
                  });
                }}>Thêm lễ</button>
              </div>
              <ul className="divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200">
                {holidays.map((row) => (
                  <li key={row.holiday_on} className="flex min-h-12 items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span>{String(row.holiday_on).slice(0, 10)} · {row.title}</span>
                    {canEdit ? <button type="button" className="btn btn-secondary min-h-11" onClick={() => void fetch("/api/pay-setup", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "holiday_remove", holiday_on: row.holiday_on }) }).then(async (response) => {
                      const body = await response.json().catch(() => ({})) as { message?: string };
                      if (!response.ok) {
                        setMessage(body.message || "Không xóa được ngày lễ.");
                        return;
                      }
                      invalidateAfterMutation("/api/pay-setup");
                      return load(true);
                    })}>Xóa</button> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Sheet>
      ) : null}
      {canEdit ? <button disabled={busy} className="btn btn-primary min-h-11">Lưu cài đặt</button> : <p className="text-sm text-slate-600">Bạn chỉ xem cài đặt.</p>}
    </form>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="flex max-h-[88dvh] w-full max-w-3xl flex-col rounded-2xl bg-white" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <h2 className="section-title">{title}</h2>
          <button type="button" className="min-h-11 px-3 text-sm font-semibold text-[#9A3412]" onClick={onClose}>Đóng</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{children}</div>
      </div>
    </div>
  );
}
