"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getJson, invalidate } from "@/lib/api/cache";
import { PERSON_PAPER_KINDS, paperKindLabel } from "@/lib/construction/papers";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { PaperCapture } from "@/components/manage/PaperCapture";
import { fileOpenHref } from "@/lib/storage/href";
import { ChoiceButtons } from "@/components/ui/ChoiceButtons";
import { DeskTabs } from "@/components/ui/DeskTabs";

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
  khoi?: string;
  contractType?: string;
  probationEnd?: string;
  p1?: number;
  meal?: number;
  fieldDaily?: number;
  phonePay?: number;
  responsibility?: number;
  p3?: number;
  probationSalary?: number;
  dailyRate?: number;
  camp?: boolean;
  bhxh?: boolean;
  dependents?: number;
  ck08?: boolean;
  otPolicy?: string;
  otBase?: string;
  workDays?: number;
  paidLeaveDays?: number;
  fieldDays?: number;
  kpiK?: number;
  advance?: number;
  mealPay?: number;
  fieldPay?: number;
  bhxhWorker?: number;
  tax?: number;
  gross?: number;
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
  kind?: string;
  profileId?: string;
};

type Safety = { id: string; title: string; kind?: string; paperNo?: string; fileUrl?: string; issuedOn: string; expiresOn: string; note: string };
type Watch = { kind: string; text: string };
type Pack = {
  message?: string;
  people?: Person[];
  total?: number;
  journal?: string;
  canEdit?: boolean;
  canEditSafety?: boolean;
  canSeeSafety?: boolean;
  canPost?: boolean;
  canRun?: boolean;
  canLock?: boolean;
  canUnlock?: boolean;
  closed?: boolean;
  run?: { step?: number; locked?: boolean };
  watch?: Watch[];
  sql?: string;
  setup?: { field1: number; field2: number; field3: number; probationDays: number };
};

const money = (value: number) => new Intl.NumberFormat("vi-VN").format(Math.round(value || 0));
const field = "field text-sm";
const STEPS = ["Bước 1", "Bước 2", "Bước 3", "Bước 4", "Bước 5", "Bước 6"] as const;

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
  const [canRun, setCanRun] = useState(false);
  const [canLock, setCanLock] = useState(false);
  const [closed, setClosed] = useState(false);
  const [locked, setLocked] = useState(false);
  const [actor, setActor] = useState("");
  const [picked, setPicked] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [paperFiles, setPaperFiles] = useState<Record<string, string>>({});
  const [setup, setSetup] = useState({ field1: 150_000, field2: 200_000, field3: 300_000, probationDays: 60 });

  async function load(month = period, force = false) {
    const entry = await getJson(`/api/payroll?period=${month}`, force);
    const body = entry.body as Pack;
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
    setCanRun(Boolean(body.canRun));
    setCanLock(Boolean(body.canLock));
    setActor(body.canUnlock ? "superadmin" : "");
    setClosed(Boolean(body.closed));
    setLocked(Boolean(body.run?.locked));
    setWatch(body.watch || []);
    if (body.setup) setSetup(body.setup);
    setMessage(body.sql || "");
    setPicked((current) => current || (body.people || []).find((person) => person.kind !== "nhan_cong" || person.profileId)?.id || body.people?.[0]?.id || "");
  }

  useEffect(() => {
    const boot = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(boot);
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

  const shown = useMemo(() => {
    const staff = tab === "ho-so" ? people.filter((person) => person.kind !== "nhan_cong" || person.profileId) : people;
    const needle = query.trim().toLocaleLowerCase("vi");
    if (!needle) return staff;
    return staff.filter((person) => `${person.name} ${person.role} ${person.phone}`.toLocaleLowerCase("vi").includes(needle));
  }, [people, query, tab]);
  const person = shown.find((row) => row.id === picked) || shown[0] || null;

  return (
    <div className="space-y-3">
      {mode === "all" ? (
        <div role="tablist" className="desk-tabs ledger-tabs">
          {([["ho-so", "Hồ sơ"], ["luong", "Lương"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "is-on" : ""} onClick={() => openTab(id)}>{label}</button>
          ))}
        </div>
      ) : null}
      {watch.length ? (
        <section className="rounded-2xl bg-[#FFF7ED] p-3 ring-1 ring-[#FDBA74]">
          <h2 className="text-sm font-semibold text-[#9A3412]">Cần xem</h2>
          <div className="mt-2 grid gap-1 lg:grid-cols-2">
            {watch.slice(0, 8).map((item) => <p key={item.text} className="text-sm text-slate-800">{item.text}</p>)}
          </div>
        </section>
      ) : null}
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {tab === "ho-so" ? (
        <div className="grid items-start gap-3 xl:grid-cols-[minmax(14rem,0.7fr)_minmax(0,1.3fr)]">
          <div className="space-y-2">
            <input className={field} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm người" aria-label="Tìm người" />
            <ul className="max-h-[36rem] space-y-1 overflow-y-auto">
              {shown.map((row) => (
                <li key={row.id}>
                  <button type="button" onClick={() => setPicked(row.id)} className={`flex min-h-11 w-full flex-col rounded-xl px-3 py-2 text-left text-sm ring-1 ${person?.id === row.id ? "bg-amber-50 ring-amber-400" : "ring-slate-200"}`}>
                    <span className="font-semibold text-slate-900">{row.name}</span>
                    <span className="text-xs text-slate-500">{row.khoi === "van_phong" ? "Văn phòng" : row.khoi === "ky_thuat" ? "Kỹ thuật" : "Chưa chọn khối"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {person ? (
            <form key={person.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200" onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void send({
                kind: "terms",
                worker_id: person.id,
                pay_kind: data.get("pay_kind") || person.payKind,
                base_pay: data.get("base_pay") || person.basePay,
                standard_days: data.get("standard_days") || person.standardDays,
                ot_weekday: person.otWeekday,
                ot_weekend: person.otWeekend,
                id_no: data.get("id_no"),
                started_on: data.get("started_on"),
                dossier_note: data.get("dossier_note"),
                born_on: data.get("born_on"),
                address: data.get("address"),
                emergency_name: data.get("emergency_name"),
                emergency_phone: data.get("emergency_phone"),
                khoi: data.get("khoi"),
                contract_type: data.get("contract_type"),
                probation_end: data.get("probation_end"),
                p1: data.get("p1"),
                meal: data.get("meal"),
                field_daily: data.get("field_daily"),
                phone_pay: data.get("phone_pay"),
                responsibility: data.get("responsibility"),
                p3: data.get("p3"),
                probation_salary: data.get("probation_salary"),
                daily_rate: data.get("daily_rate"),
                camp: data.get("camp") === "on",
                bhxh: data.get("bhxh") === "on",
                dependents: data.get("dependents"),
                ck08: data.get("ck08") === "on",
                ot_policy: data.get("ot_policy"),
                ot_base: data.get("ot_base"),
                effective_on: data.get("effective_on"),
              });
            }}>
              <h2 className="font-semibold text-slate-950">{person.name}</h2>
              <p className="text-sm text-slate-500">{person.role || "Chưa ghi việc"}{person.phone ? ` · ${person.phone}` : ""}</p>
              <div className="mt-3">
                <DeskTabs tabs={["Việc", "Hợp đồng", "Lương", "Giấy tờ"]}>
                  <div className="grid gap-2 lg:grid-cols-2">
                    <label className="block"><span className="field-label">Khối</span>
                      <div className="mt-1 grid grid-cols-2 gap-2">
                        <label className="flex min-h-11 items-center gap-2 rounded-xl bg-slate-50 px-3"><input type="radio" name="khoi" value="van_phong" defaultChecked={person.khoi === "van_phong"} disabled={!canEdit} />Văn phòng</label>
                        <label className="flex min-h-11 items-center gap-2 rounded-xl bg-slate-50 px-3"><input type="radio" name="khoi" value="ky_thuat" defaultChecked={person.khoi === "ky_thuat"} disabled={!canEdit} />Kỹ thuật</label>
                      </div>
                    </label>
                    <input type="hidden" name="pay_kind" value={person.payKind} />
                    <input type="hidden" name="base_pay" value={person.basePay} />
                    <input type="hidden" name="standard_days" value={person.standardDays} />
                    <label className="text-sm text-slate-500">Ngày vào làm<input name="started_on" type="date" defaultValue={person.startedOn} className={field} disabled={!canEdit} /></label>
                    <input name="dossier_note" defaultValue={person.dossier} placeholder="Vị trí, ghi chú" className={`${field} lg:col-span-2`} disabled={!canEdit} />
                  </div>
                  <div className="grid gap-2 lg:grid-cols-3">
                    {[["OFFICIAL", "Chính thức"], ["PROBATION", "Thử việc"], ["SEASONAL", "Thời vụ"]].map(([id, label]) => (
                      <label key={id} className="flex min-h-11 items-center gap-2 rounded-xl bg-slate-50 px-3"><input type="radio" name="contract_type" value={id} defaultChecked={person.contractType === id} disabled={!canEdit} />{label}</label>
                    ))}
                    <label className="text-sm text-slate-500">Hết thử việc<input name="probation_end" type="date" defaultValue={person.probationEnd} className={field} disabled={!canEdit} /></label>
                    {canEdit && person.contractType === "PROBATION" ? (
                      <button type="button" className="btn btn-secondary min-h-11" disabled={busy} onClick={() => void send({ kind: "confirm_official", worker_id: person.id })}>Chuyển chính thức</button>
                    ) : null}
                  </div>
                  <div className="grid gap-2 lg:grid-cols-3">
                    <input name="p1" type="number" min="0" defaultValue={person.p1} placeholder="P1" className={field} disabled={!canEdit} />
                    <input name="meal" type="number" min="0" defaultValue={person.meal} placeholder="Ăn ca" className={field} disabled={!canEdit} />
                    <label className="block lg:col-span-3">
                      <span className="field-label">Lưu động mức</span>
                      <div className="mt-1 grid grid-cols-3 gap-2">
                        {[setup.field1, setup.field2, setup.field3].map((level) => (
                          <label key={level} className="flex min-h-11 items-center gap-2 rounded-xl bg-slate-50 px-3 text-sm"><input type="radio" name="field_pick" defaultChecked={Number(person.fieldDaily) === level} disabled={!canEdit} onChange={() => {
                            const box = document.getElementById(`field-daily-${person.id}`) as HTMLInputElement | null;
                            if (box) box.value = String(level);
                          }} />{money(level)}</label>
                        ))}
                      </div>
                      <input id={`field-daily-${person.id}`} name="field_daily" type="number" min="0" defaultValue={person.fieldDaily} placeholder="Lưu động/ngày" className={`${field} mt-2`} disabled={!canEdit} />
                    </label>
                    <input name="phone_pay" type="number" min="0" defaultValue={person.phonePay} placeholder="Điện thoại" className={field} disabled={!canEdit} />
                    <input name="responsibility" type="number" min="0" defaultValue={person.responsibility} placeholder="Trách nhiệm" className={field} disabled={!canEdit} />
                    <input name="p3" type="number" min="0" defaultValue={person.p3} placeholder="P3" className={field} disabled={!canEdit} />
                    <input name="probation_salary" type="number" min="0" defaultValue={person.probationSalary} placeholder="Lương thử việc" className={field} disabled={!canEdit} />
                    <input name="daily_rate" type="number" min="0" defaultValue={person.dailyRate} placeholder="Đơn giá thời vụ" className={field} disabled={!canEdit} />
                    <input name="dependents" type="number" min="0" defaultValue={person.dependents} placeholder="Người phụ thuộc" className={field} disabled={!canEdit} />
                    <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="camp" defaultChecked={person.camp} disabled={!canEdit} />Ở camp</label>
                    <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="bhxh" defaultChecked={person.bhxh} disabled={!canEdit} />BHXH</label>
                    <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="ck08" defaultChecked={person.ck08} disabled={!canEdit} />Cam kết 08</label>
                    <label className="text-sm text-slate-500">Ngày hiệu lực<input name="effective_on" type="date" defaultValue={todayInHoChiMinh()} className={field} disabled={!canEdit} /></label>
                    <label className="block">
                      <span className="field-label">Làm thêm</span>
                      <div className="mt-1 grid grid-cols-3 gap-2">
                        {([["", "Theo cài đặt"], ["STATUTORY", "Theo luật"], ["NORMAL", "Mức thường"], ["CUSTOM", "Mức riêng"]] as const).map(([id, label]) => (
                          <label key={id || "setup"} className="flex min-h-11 items-center gap-2 rounded-xl bg-slate-50 px-3 text-sm"><input type="radio" name="ot_policy" value={id} defaultChecked={(person.otPolicy || "") === id} disabled={!canEdit} />{label}</label>
                        ))}
                      </div>
                    </label>
                    <label className="block">
                      <span className="field-label">Nền đơn giá</span>
                      <div className="mt-1 grid grid-cols-2 gap-2">
                        {([["", "Theo cài đặt"], ["P1_ONLY", "P1"], ["P1_PLUS_P3", "P1+P3"], ["FULL_GROSS", "Gross"], ["CUSTOM_FIXED", "Khoán"]] as const).map(([id, label]) => (
                          <label key={id || "setup"} className="flex min-h-11 items-center gap-2 rounded-xl bg-slate-50 px-3 text-sm"><input type="radio" name="ot_base" value={id} defaultChecked={(person.otBase || "") === id} disabled={!canEdit} />{label}</label>
                        ))}
                      </div>
                    </label>
                    <input name="base_pay_show" type="number" min="0" defaultValue={person.basePay} placeholder="Lương cũ nếu chưa gắn 3P" className={field} disabled={!canEdit} onChange={(event) => {
                      const hidden = event.currentTarget.form?.elements.namedItem("base_pay") as HTMLInputElement | null;
                      if (hidden) hidden.value = event.currentTarget.value;
                    }} />
                  </div>
                  <div className="space-y-3">
                    <div className="grid gap-2 lg:grid-cols-2">
                      <input name="id_no" defaultValue={person.idNo} placeholder="CCCD" className={field} disabled={!canEdit} />
                      <label className="text-sm text-slate-500">Ngày sinh<input name="born_on" type="date" defaultValue={person.bornOn} className={field} disabled={!canEdit} /></label>
                      <input name="address" defaultValue={person.address} placeholder="Địa chỉ" className={`${field} lg:col-span-2`} disabled={!canEdit} />
                      <input name="emergency_name" defaultValue={person.emergencyName} placeholder="Người liên hệ" className={field} disabled={!canEdit} />
                      <input name="emergency_phone" defaultValue={person.emergencyPhone} placeholder="Điện thoại liên hệ" className={field} disabled={!canEdit} />
                    </div>
                    {canSeeSafety ? (
                      <div className="space-y-2">
                        {(person.safety || []).map((paper) => (
                          <div key={paper.id} className="grid gap-2 rounded-xl bg-slate-50 p-3 text-sm lg:grid-cols-[1fr_auto]">
                            <p>{paper.title}{paper.expiresOn ? ` · hết hạn ${paper.expiresOn}` : ""}</p>
                            {canEditSafety ? <PaperCapture fileUrl={paper.fileUrl} disabled={busy} onUploaded={(url) => void send({ kind: "safety_file", id: paper.id, file_url: url })} /> : fileOpenHref(paper.fileUrl) ? <a href={fileOpenHref(paper.fileUrl)} target="_blank" rel="noreferrer" className="font-semibold text-[#9A3412]">Xem</a> : null}
                          </div>
                        ))}
                        {canEditSafety ? (
                          <div id={`paper-${person.id}`} className="grid gap-2 rounded-xl bg-white p-3 ring-1 ring-slate-200 lg:grid-cols-2">
                            <SafetyKindPick />
                            <input name="paper_no" placeholder="Số giấy" className={field} />
                            <input name="issued_on" type="date" className={field} aria-label="Ngày cấp" />
                            <input name="expires_on" type="date" className={field} aria-label="Ngày hết hạn" />
                            <PaperCapture fileUrl={paperFiles[person.id]} disabled={busy} onUploaded={(url) => setPaperFiles({ ...paperFiles, [person.id]: url })} />
                            <button type="button" className="btn btn-secondary min-h-11" disabled={busy} onClick={() => {
                              const box = document.getElementById(`paper-${person.id}`);
                              const value = (name: string) => (box?.querySelector(`[name="${name}"]`) as HTMLInputElement | null)?.value || "";
                              void send({
                                kind: "safety",
                                worker_id: person.id,
                                safety_kind: value("safety_kind"),
                                paper_no: value("paper_no"),
                                issued_on: value("issued_on"),
                                expires_on: value("expires_on"),
                                file_url: paperFiles[person.id] || "",
                              });
                            }}>Thêm giấy</button>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </DeskTabs>
              </div>
              {canEdit ? <button disabled={busy} className="btn btn-primary mt-3 min-h-11">Lưu hồ sơ</button> : null}
            </form>
          ) : <p className="text-sm text-slate-500">Chưa có nhân sự.</p>}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid gap-2 lg:grid-cols-[12rem_1fr_auto]">
            <input type="month" className={field} value={period} onChange={(event) => { setPeriod(event.target.value); void load(event.target.value, true); }} />
            <p className="self-center text-sm">Thực lĩnh <b>{money(total)} đ</b>{journal ? ` · Đã ghi ${journal}` : ""}{closed ? " · Công đã chốt" : " · Chưa chốt công"}{locked ? " · Kỳ đã khóa" : ""}</p>
            <a className="btn btn-secondary min-h-11" href={`/api/payroll/xlsx?period=${encodeURIComponent(period)}`}>Tải Excel</a>
          </div>
          <DeskTabs tabs={[...STEPS]}>
            <p className="text-sm text-slate-700">{closed ? "Chấm công tháng này đã chốt." : "Chốt chấm công ở Tổng kết tháng trước khi tính lương."}</p>
            <MonthInputTable people={people} period={period} canRun={canRun} locked={locked} busy={busy} send={send} prefix="in" />
            <button type="button" className="btn btn-primary min-h-11" disabled={busy || !canRun || !closed || locked} onClick={() => void send({ kind: "calc", period })}>Tính lương</button>
            <div className="space-y-3">
              <div className="phone-table overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
                <table className="w-full text-left text-sm">
                  <thead><tr className="border-b text-xs uppercase text-slate-500"><th className="px-3 py-2">Người</th><th className="px-3 py-2">Công</th><th className="px-3 py-2">Gross</th><th className="px-3 py-2">BHXH</th><th className="px-3 py-2">Thuế</th><th className="px-3 py-2">Thực lĩnh</th></tr></thead>
                  <tbody>
                    {people.map((row) => (
                      <tr key={row.id} className="border-b border-slate-100">
                        <td className="px-3 py-2 font-semibold" data-label="Người">{row.name}{row.missing ? " · thiếu hồ sơ" : ""}</td>
                        <td className="px-3 py-2" data-label="Công">{row.dayUnits}</td>
                        <td className="px-3 py-2" data-label="Gross">{money(row.gross || row.base)}</td>
                        <td className="px-3 py-2" data-label="BHXH">{money(row.bhxhWorker || 0)}</td>
                        <td className="px-3 py-2" data-label="Thuế">{money(row.tax || 0)}</td>
                        <td className="px-3 py-2" data-label="Thực lĩnh">{money(row.net)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <MonthInputTable people={people} period={period} canRun={canRun} locked={locked} busy={busy} send={send} prefix="rv" />
            </div>
            <div className="flex flex-wrap gap-2">
              {canLock && !locked ? <button type="button" className="btn btn-primary min-h-11" disabled={busy} onClick={() => void send({ kind: "lock", period })}>Chốt lương</button> : null}
              {locked ? <p className="text-sm text-slate-600">Kỳ này đã khóa.</p> : null}
              {locked && actor === "superadmin" ? <button type="button" className="btn btn-secondary min-h-11" disabled={busy} onClick={() => {
                const note = window.prompt("Lý do mở khóa") || "";
                if (note.trim()) void send({ kind: "unlock", period, note });
              }}>Mở khóa</button> : null}
            </div>
            <div className="space-y-2">
              <a className="btn btn-secondary min-h-11" href={`/api/payroll/xlsx?period=${encodeURIComponent(period)}`}>Tải Excel bảng lương</a>
              {canPost && !journal ? (
                <button type="button" disabled={busy || total <= 0} className="btn btn-primary min-h-11" onClick={() => {
                  if (!window.confirm(`Ghi lương ${period} vào sổ cái, Nợ 642 Có 334?`)) return;
                  void send({ kind: "post", period }).then((result) => {
                    if (result && result.code) setMessage(`Đã ghi ${result.code}. Xem ở Ghi sổ.`);
                  });
                }}>Ghi lương vào sổ cái</button>
              ) : null}
            </div>
          </DeskTabs>
        </div>
      )}
    </div>
  );
}

function MonthInputTable({ people, period, canRun, locked, busy, send, prefix }: { people: Person[]; period: string; canRun: boolean; locked: boolean; busy: boolean; send: (payload: Record<string, unknown>) => Promise<unknown>; prefix: string }) {
  return (
    <div className="phone-table overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
      <table className="w-full text-left text-sm">
        <thead><tr className="border-b text-xs uppercase text-slate-500"><th className="px-3 py-2">Người</th><th className="px-3 py-2">Phép</th><th className="px-3 py-2">Hiện trường</th><th className="px-3 py-2">K</th><th className="px-3 py-2">Tạm ứng</th><th className="px-3 py-2">Thưởng</th><th className="px-3 py-2">Trừ</th><th className="px-3 py-2">Lưu</th></tr></thead>
        <tbody>
          {people.map((row) => (
            <tr key={`${prefix}-${period}-${row.id}`} className="border-b border-slate-100">
              <td className="px-3 py-2 font-semibold" data-label="Người">{row.name}</td>
              <td className="px-3 py-2" data-label="Phép"><input id={`${prefix}-leave-${row.id}`} className={field} type="number" defaultValue={row.paidLeaveDays || 0} disabled={!canRun || locked} /></td>
              <td className="px-3 py-2" data-label="Hiện trường"><input id={`${prefix}-field-${row.id}`} className={field} type="number" defaultValue={row.fieldDays || 0} disabled={!canRun || locked} /></td>
              <td className="px-3 py-2" data-label="K"><input id={`${prefix}-k-${row.id}`} className={field} type="number" step="0.1" defaultValue={row.kpiK || 1} disabled={!canRun || locked} /></td>
              <td className="px-3 py-2" data-label="Tạm ứng"><input id={`${prefix}-adv-${row.id}`} className={field} type="number" defaultValue={row.advance || 0} disabled={!canRun || locked} /></td>
              <td className="px-3 py-2" data-label="Thưởng"><input id={`${prefix}-bonus-${row.id}`} className={field} type="number" defaultValue={row.bonus || 0} disabled={!canRun || locked} /></td>
              <td className="px-3 py-2" data-label="Trừ"><input id={`${prefix}-deduct-${row.id}`} className={field} type="number" defaultValue={row.deduction || 0} disabled={!canRun || locked} /></td>
              <td className="px-3 py-2" data-label="Lưu"><button type="button" className="btn btn-secondary min-h-11" disabled={busy || !canRun || locked} onClick={() => void send({
                kind: "month_input",
                worker_id: row.id,
                period,
                paid_leave_days: (document.getElementById(`${prefix}-leave-${row.id}`) as HTMLInputElement | null)?.value,
                field_days: (document.getElementById(`${prefix}-field-${row.id}`) as HTMLInputElement | null)?.value,
                kpi_k: (document.getElementById(`${prefix}-k-${row.id}`) as HTMLInputElement | null)?.value,
                advance: (document.getElementById(`${prefix}-adv-${row.id}`) as HTMLInputElement | null)?.value,
                bonus: (document.getElementById(`${prefix}-bonus-${row.id}`) as HTMLInputElement | null)?.value,
                deduction: (document.getElementById(`${prefix}-deduct-${row.id}`) as HTMLInputElement | null)?.value,
              })}>Lưu</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SafetyKindPick() {
  const [value, setValue] = useState<string>(PERSON_PAPER_KINDS[0] || "kham_suc_khoe");
  return <ChoiceButtons label="Loại giấy" name="safety_kind" value={value} changeLabel="Đổi loại giấy" options={PERSON_PAPER_KINDS.map((kind) => ({ id: kind, label: paperKindLabel(kind) }))} onChange={setValue} />;
}

