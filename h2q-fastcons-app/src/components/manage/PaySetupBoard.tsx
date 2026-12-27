"use client";

import { FormEvent, useEffect, useState } from "react";
import { DeskTabs } from "@/components/ui/DeskTabs";
import { defaultPaySetup, type PaySetup } from "@/lib/construction/pay-setup";
import { getJson, invalidateAfterMutation } from "@/lib/api/cache";

const field = "field text-sm";

export function PaySetupBoard() {
  const [setup, setSetup] = useState<PaySetup>(defaultPaySetup());
  const [holidays, setHolidays] = useState<{ holiday_on: string; title: string }[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState("");
  const [title, setTitle] = useState("Ngày lễ");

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

  return (
    <form className="space-y-3" onSubmit={(event) => void save(event)}>
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      <DeskTabs tabs={["Ca", "Công", "Làm thêm", "BHXH", "Thuế", "Lễ"]}>
        <div className="grid gap-3 lg:grid-cols-5">
          <label className="block"><span className="field-label">Giờ vào chuẩn</span><input className={`${field} mt-1`} type="time" value={setup.startAt} disabled={!canEdit} onChange={(event) => setSetup({ ...setup, startAt: event.target.value })} /></label>
          <label className="block"><span className="field-label">Nửa buổi</span><input className={`${field} mt-1`} type="time" value={setup.morningEnd} disabled={!canEdit} onChange={(event) => setSetup({ ...setup, morningEnd: event.target.value })} /></label>
          <label className="block"><span className="field-label">Đủ ca</span><input className={`${field} mt-1`} type="time" value={setup.fullLeave} disabled={!canEdit} onChange={(event) => setSetup({ ...setup, fullLeave: event.target.value })} /></label>
          <label className="block"><span className="field-label">Vắng muộn</span><input className={`${field} mt-1`} type="time" value={setup.lateAbsent} disabled={!canEdit} onChange={(event) => setSetup({ ...setup, lateAbsent: event.target.value })} /></label>
          {num("minStay", "Ở lại tối thiểu (phút)")}
        </div>
        <div className="grid gap-3 lg:grid-cols-4">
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
        <div className="grid gap-3 lg:grid-cols-4">
          <label className="block">
            <span className="field-label">Chế độ</span>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {([["STATUTORY", "Theo luật"], ["NORMAL", "Mức thường"], ["CUSTOM", "Mức riêng"]] as const).map(([id, label]) => (
                <button key={id} type="button" disabled={!canEdit} className={`btn min-h-11 ${setup.otPolicy === id ? "btn-primary" : "btn-secondary"}`} onClick={() => setSetup({ ...setup, otPolicy: id })}>{label}</button>
              ))}
            </div>
          </label>
          <label className="block lg:col-span-1">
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
          <label className="flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-slate-200">
            <input type="checkbox" className="size-4" checked={setup.fieldOnExtra} disabled={!canEdit} onChange={(event) => setSetup({ ...setup, fieldOnExtra: event.target.checked })} />
            Lưu động ngày làm thêm
          </label>
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          {num("bhxhWorker", "BHXH người lao động", "0.001")}
          {num("bhxhCompany", "BHXH công ty", "0.001")}
          {num("bhxhFloor", "Sàn BHXH")}
        </div>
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
          <div className="phone-table overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="px-3 py-2">Ngày</th><th className="px-3 py-2">Tên</th><th className="px-3 py-2">Xóa</th></tr></thead>
              <tbody>
                {holidays.map((row) => (
                  <tr key={row.holiday_on} className="border-b border-slate-100">
                    <td className="px-3 py-2" data-label="Ngày">{String(row.holiday_on).slice(0, 10)}</td>
                    <td className="px-3 py-2" data-label="Tên">{row.title}</td>
                    <td className="px-3 py-2" data-label="Xóa">{canEdit ? <button type="button" className="btn btn-secondary min-h-11" onClick={() => void fetch("/api/pay-setup", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "holiday_remove", holiday_on: row.holiday_on }) }).then(async (response) => {
                      const body = await response.json().catch(() => ({})) as { message?: string };
                      if (!response.ok) {
                        setMessage(body.message || "Không xóa được ngày lễ.");
                        return;
                      }
                      invalidateAfterMutation("/api/pay-setup");
                      return load(true);
                    })}>Xóa</button> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </DeskTabs>
      {canEdit ? <button disabled={busy} className="btn btn-primary min-h-11">Lưu cài đặt</button> : <p className="text-sm text-slate-600">Bạn chỉ xem cài đặt.</p>}
    </form>
  );
}
