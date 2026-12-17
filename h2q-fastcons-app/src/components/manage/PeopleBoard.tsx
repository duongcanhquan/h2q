"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getJson, invalidate } from "@/lib/api/cache";
import { todayInHoChiMinh } from "@/lib/construction/rules";

type Person = {
  id: string;
  name: string;
  role: string;
  phone: string;
  payKind: "thang" | "ngay";
  basePay: number;
  standardDays: number;
  otWeekday: number;
  otWeekend: number;
  idNo: string;
  startedOn: string;
  dossier: string;
  bornOn: string;
  address: string;
  emergencyName: string;
  emergencyPhone: string;
  safety: Safety[];
  dayUnits: number;
  absentUnits: number;
  base: number;
  overtime: number;
  bonus: number;
  deduction: number;
  net: number;
  missing: boolean;
  note: string;
};

type Safety = { id: string; title: string; issuedOn: string; expiresOn: string; note: string };
type Watch = { kind: string; text: string };

const money = (value: number) => new Intl.NumberFormat("vi-VN").format(Math.round(value || 0));
const field = "field text-sm";

export function PeopleBoard({ mode = "all" }: { mode?: "all" | "luong" }) {
  const router = useRouter();
  const params = useSearchParams();
  const tab = mode === "luong" || params.get("tab") === "luong" ? "luong" : "ho-so";
  const [period, setPeriod] = useState(todayInHoChiMinh().slice(0, 7));
  const [watch, setWatch] = useState<Watch[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [total, setTotal] = useState(0);
  const [journal, setJournal] = useState("");
  const [canEdit, setCanEdit] = useState(false);
  const [canPost, setCanPost] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(month = period, force = false) {
    const entry = await getJson(`/api/payroll?period=${month}`, force);
    const body = entry.body as { message?: string; people?: Person[]; total?: number; journal?: string; canEdit?: boolean; canPost?: boolean; watch?: Watch[] };
    if (!entry.ok) {
      setMessage(body.message || "Không tải được hồ sơ lương.");
      return;
    }
    setPeople(body.people || []);
    setTotal(Number(body.total) || 0);
    setJournal(body.journal || "");
    setCanEdit(Boolean(body.canEdit));
    setCanPost(Boolean(body.canPost));
    setWatch(body.watch || []);
    setMessage("");
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function send(payload: Record<string, unknown>) {
    setBusy(true);
    const response = await fetch("/api/payroll", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không lưu được.");
      return false;
    }
    invalidate("/api/payroll");
    await load(period, true);
    if (body.message) setMessage(body.message);
    return body as { code?: string };
  }

  function openTab(next: "ho-so" | "luong") {
    router.replace(next === "ho-so" ? "/people" : "/people?tab=luong");
  }

  return (
    <div className="space-y-4">
      {mode === "all" ? (
        <div role="tablist" className="desk-tabs ledger-tabs">
          {([["ho-so", "Hồ sơ"], ["luong", "Lương"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "is-on" : ""} onClick={() => openTab(id)}>{label}</button>
          ))}
        </div>
      ) : null}
      {watch.length ? (
        <section className="rounded-2xl bg-[#FFF7ED] p-4 ring-1 ring-[#FDBA74]">
          <h2 className="text-sm font-semibold text-[#9A3412]">Cần xem</h2>
          {watch.map((item) => <p key={item.text} className="mt-2 text-sm text-slate-800">{item.text}</p>)}
        </section>
      ) : null}
      <p className="text-sm text-slate-600">Lương tháng trả đủ mức, trừ ngày vắng và nửa ngày. Lương ngày tính theo ngày có mặt. Tăng ca lấy giờ đã chấm: ngày thường theo hệ số ngày thường, thứ bảy và chủ nhật theo hệ số cuối tuần. Ngày lễ nhập vào thưởng.</p>
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {tab === "ho-so" ? (
        <div className="list-rows grid gap-3 lg:grid-cols-2">
          {people.map((person) => (
            <form key={person.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200" onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void send({
                kind: "terms",
                worker_id: person.id,
                pay_kind: data.get("pay_kind"),
                base_pay: data.get("base_pay"),
                standard_days: data.get("standard_days"),
                ot_weekday: data.get("ot_weekday"),
                ot_weekend: data.get("ot_weekend"),
                id_no: data.get("id_no"),
                started_on: data.get("started_on"),
                dossier_note: data.get("dossier_note"),
                born_on: data.get("born_on"),
                address: data.get("address"),
                emergency_name: data.get("emergency_name"),
                emergency_phone: data.get("emergency_phone"),
              });
            }}>
              <h2 className="font-semibold text-slate-950">{person.name}</h2>
              <p className="text-sm text-slate-500">{person.role || "Chưa ghi việc"}{person.phone ? ` · ${person.phone}` : ""}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <select name="pay_kind" defaultValue={person.payKind} className={field} disabled={!canEdit}>
                  <option value="thang">Lương tháng</option>
                  <option value="ngay">Lương ngày</option>
                </select>
                <input name="base_pay" type="number" min="0" step="1" defaultValue={person.basePay} placeholder="Mức lương" className={field} disabled={!canEdit} />
                <input name="standard_days" type="number" min="1" max="31" step="1" defaultValue={person.standardDays} placeholder="Ngày công chuẩn" className={field} disabled={!canEdit} />
                <input name="id_no" defaultValue={person.idNo} placeholder="Số hồ sơ, CCCD" className={field} disabled={!canEdit} />
                <label className="text-sm text-slate-500">Ngày vào làm
                  <input name="started_on" type="date" defaultValue={person.startedOn} className={field} disabled={!canEdit} />
                </label>
                <label className="text-sm text-slate-500">Ngày sinh
                  <input name="born_on" type="date" defaultValue={person.bornOn} className={field} disabled={!canEdit} />
                </label>
                <input name="address" defaultValue={person.address} placeholder="Địa chỉ" className={`${field} sm:col-span-2`} disabled={!canEdit} />
                <input name="emergency_name" defaultValue={person.emergencyName} placeholder="Người liên hệ khi cần" className={field} disabled={!canEdit} />
                <input name="emergency_phone" defaultValue={person.emergencyPhone} placeholder="Điện thoại người liên hệ" className={field} disabled={!canEdit} />
                <input name="ot_weekday" type="number" min="0" max="5" step="0.1" defaultValue={person.otWeekday} placeholder="Hệ số ngày thường" className={field} disabled={!canEdit} />
                <input name="ot_weekend" type="number" min="0" max="5" step="0.1" defaultValue={person.otWeekend} placeholder="Hệ số cuối tuần" className={field} disabled={!canEdit} />
                <input name="dossier_note" defaultValue={person.dossier} placeholder="Ghi chú hồ sơ" className={`${field} sm:col-span-2`} disabled={!canEdit} />
              </div>
              {canEdit ? <button disabled={busy} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Lưu hồ sơ</button> : null}
              <div className="mt-4 border-t border-slate-100 pt-3">
                <h3 className="text-sm font-semibold text-slate-950">Hồ sơ an toàn</h3>
                {(person.safety || []).map((paper) => (
                  <p key={paper.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
                    <span>{paper.title}{paper.expiresOn ? ` · hết hạn ${paper.expiresOn}` : ""}</span>
                    {canEdit ? <button type="button" className="min-h-11 font-semibold text-[#9A3412]" disabled={busy} onClick={() => void send({ kind: "safety_remove", id: paper.id })}>Xóa</button> : null}
                  </p>
                ))}
                {(person.safety || []).length === 0 ? <p className="mt-2 text-sm text-slate-500">Chưa có giấy khám, thẻ an toàn hoặc đào tạo.</p> : null}
                {canEdit ? (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <input name="safety_title" placeholder="Tên giấy, ví dụ Khám sức khỏe" className={field} />
                    <input name="safety_expires" type="date" className={field} aria-label="Ngày hết hạn" />
                    <button type="button" disabled={busy} className="btn btn-secondary sm:col-span-2" onClick={(event) => {
                      const form = event.currentTarget.form;
                      if (!form) return;
                      const data = new FormData(form);
                      void send({ kind: "safety", worker_id: person.id, title: data.get("safety_title"), expires_on: data.get("safety_expires") });
                    }}>Thêm giấy</button>
                  </div>
                ) : null}
              </div>
            </form>
          ))}
          {people.length === 0 ? <p className="text-sm text-slate-500">Chưa có nhân sự. Thêm ở Điều hành đội.</p> : null}
        </div>
      ) : (
        <div className="list-rows space-y-3">
          <form className="flex flex-wrap items-center gap-2" onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void load(period, true);
          }}>
            <input type="month" className={field} value={period} onChange={(event) => setPeriod(event.target.value)} />
            <button type="submit" className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Xem tháng</button>
            <p className="text-sm">Thực lĩnh <b>{money(total)} đ</b>{journal ? ` · Đã ghi ${journal}` : ""}</p>
          </form>
          {people.map((person) => (
            <form key={`${person.id}-${period}`} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200" onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void send({ kind: "adjust", worker_id: person.id, period, bonus: data.get("bonus"), deduction: data.get("deduction"), note: data.get("note") });
            }}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold text-slate-950">{person.name}</h2>
                <b>{money(person.net)} đ</b>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Công {person.dayUnits} · Vắng {person.absentUnits} · Lương {money(person.base)} · Tăng ca {money(person.overtime)}
                {person.missing ? " · Chưa có ngày công trong tháng, lương tháng đang bằng 0." : ""}
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <input name="bonus" type="number" min="0" step="1" defaultValue={person.bonus} placeholder="Thưởng" className={field} disabled={!canEdit || Boolean(journal)} />
                <input name="deduction" type="number" min="0" step="1" defaultValue={person.deduction} placeholder="Khấu trừ" className={field} disabled={!canEdit || Boolean(journal)} />
                <input name="note" defaultValue={person.note} placeholder="Lý do thưởng, khấu trừ" className={field} disabled={!canEdit || Boolean(journal)} />
              </div>
              {canEdit && !journal ? <button disabled={busy} className="btn btn-secondary mt-3">Lưu thưởng</button> : null}
            </form>
          ))}
          {canPost && !journal ? (
            <button type="button" disabled={busy || total <= 0} className="btn btn-primary" onClick={() => {
              if (!window.confirm(`Ghi lương ${period} vào sổ cái, Nợ 642 Có 334?`)) return;
              void send({ kind: "post", period }).then((result) => {
                if (result && result.code) setMessage(`Đã ghi ${result.code}. Xem ở Ghi sổ.`);
              });
            }}>Ghi lương vào sổ cái</button>
          ) : null}
          {!canPost ? <p className="text-sm text-slate-600">Kế toán hoặc kế toán trưởng bấm ghi để sinh chứng từ lương.</p> : null}
        </div>
      )}
    </div>
  );
}
