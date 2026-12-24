"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getJson, invalidate } from "@/lib/api/cache";
import { PERSON_PAPER_KINDS, paperKindLabel } from "@/lib/construction/papers";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { PaperCapture } from "@/components/manage/PaperCapture";
import { fileOpenHref } from "@/lib/storage/href";
import { ChoiceButtons } from "@/components/ui/ChoiceButtons";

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

type Safety = { id: string; title: string; kind?: string; paperNo?: string; fileUrl?: string; issuedOn: string; expiresOn: string; note: string };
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
  const [canEditSafety, setCanEditSafety] = useState(false);
  const [canSeeSafety, setCanSeeSafety] = useState(false);
  const [canPost, setCanPost] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [paperFiles, setPaperFiles] = useState<Record<string, string>>({});

  async function load(month = period, force = false) {
    const entry = await getJson(`/api/payroll?period=${month}`, force);
    const body = entry.body as { message?: string; people?: Person[]; total?: number; journal?: string; canEdit?: boolean; canEditSafety?: boolean; canSeeSafety?: boolean; canPost?: boolean; watch?: Watch[] };
    if (!entry.ok) {
      setMessage(body.message || "Không tải được hồ sơ lương.");
      return;
    }
    setPeople(body.people || []);
    setTotal(Number(body.total) || 0);
    setJournal(body.journal || "");
    setCanEdit(Boolean(body.canEdit));
    setCanEditSafety(Boolean(body.canEditSafety));
    setCanSeeSafety(Boolean(body.canSeeSafety));
    setCanPost(Boolean(body.canPost));
    setWatch(body.watch || []);
    setMessage("");
  }

  useEffect(() => {
    void load();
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
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {tab === "ho-so" ? (
        <div className="list-rows grid gap-3 lg:grid-cols-2">
          {people.map((person) => (
            <article key={person.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <form onSubmit={(event) => {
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
                <PayKindPick initial={person.payKind} disabled={!canEdit} />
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
            </form>
              {canSeeSafety ? (
              <form className="mt-4 border-t border-slate-100 pt-3" onSubmit={(event) => {
                event.preventDefault();
                if (!canEditSafety) return;
                const data = new FormData(event.currentTarget);
                void send({
                  kind: "safety",
                  worker_id: person.id,
                  paper_kind: data.get("safety_kind"),
                  paper_no: data.get("safety_no"),
                  issued_on: data.get("safety_issued"),
                  expires_on: data.get("safety_expires"),
                  file_url: paperFiles[person.id] || "",
                }).then((ok) => { if (ok) setPaperFiles((current) => ({ ...current, [person.id]: "" })); });
              }}>
                <h3 className="section-title">Hồ sơ an toàn</h3>
                {(person.safety || []).map((paper) => (
                  <div key={paper.id} className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-800">
                    <p className="flex flex-wrap items-center justify-between gap-2">
                      <span>{paper.title}{paper.paperNo ? ` · ${paper.paperNo}` : ""}{paper.expiresOn ? ` · hết hạn ${paper.expiresOn}` : ""}{paper.fileUrl ? " · đã có ảnh" : " · chưa có ảnh"}</span>
                      {canEditSafety ? <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { if (window.confirm("Xóa giấy này?")) void send({ kind: "safety_remove", id: paper.id }); }}>Xóa giấy</button> : null}
                    </p>
                    {canEditSafety ? <PaperCapture fileUrl={paper.fileUrl} disabled={busy} onUploaded={(url) => void send({ kind: "safety_file", id: paper.id, file_url: url })} /> : fileOpenHref(paper.fileUrl) ? <a href={fileOpenHref(paper.fileUrl)} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center font-semibold text-[#9A3412]">Xem</a> : null}
                  </div>
                ))}
                {(person.safety || []).length === 0 ? <p className="mt-2 text-sm text-slate-600">Chưa có giấy khám, thẻ an toàn hoặc đào tạo.</p> : null}
                {canEditSafety ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <SafetyKindPick />
                    <label className="text-sm font-medium text-slate-800">Số giấy
                      <input name="safety_no" className={`${field} mt-1`} />
                    </label>
                    <label className="text-sm font-medium text-slate-800">Ngày cấp
                      <input name="safety_issued" type="date" className={`${field} mt-1`} />
                    </label>
                    <label className="text-sm font-medium text-slate-800">Ngày hết hạn
                      <input name="safety_expires" type="date" className={`${field} mt-1`} />
                    </label>
                    <div className="sm:col-span-2">
                      <p className="field-label">Ảnh hoặc file scan</p>
                      <PaperCapture fileUrl={paperFiles[person.id] || ""} disabled={busy} onUploaded={(url) => setPaperFiles((current) => ({ ...current, [person.id]: url }))} />
                    </div>
                    <button disabled={busy} className="btn btn-secondary sm:col-span-2">Thêm giấy</button>
                  </div>
                ) : null}
              </form>
              ) : null}
            </article>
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

function PayKindPick({ initial, disabled }: { initial: string; disabled?: boolean }) {
  const [value, setValue] = useState(initial === "ngay" ? "ngay" : "thang");
  return (
    <div className="grid grid-cols-2 gap-2">
      <input type="hidden" name="pay_kind" value={value} />
      <button type="button" disabled={disabled} className={`btn min-h-12 ${value === "thang" ? "btn-primary" : "btn-secondary"}`} onClick={() => setValue("thang")}>Lương tháng</button>
      <button type="button" disabled={disabled} className={`btn min-h-12 ${value === "ngay" ? "btn-primary" : "btn-secondary"}`} onClick={() => setValue("ngay")}>Lương ngày</button>
    </div>
  );
}

function SafetyKindPick() {
  const [value, setValue] = useState<string>(PERSON_PAPER_KINDS[0] || "kham_suc_khoe");
  return <ChoiceButtons label="Loại giấy" name="safety_kind" value={value} changeLabel="Đổi loại giấy" options={PERSON_PAPER_KINDS.map((kind) => ({ id: kind, label: paperKindLabel(kind) }))} onChange={setValue} />;
}
