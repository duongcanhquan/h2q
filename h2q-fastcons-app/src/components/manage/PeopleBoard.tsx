"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getJson, invalidate } from "@/lib/api/cache";
import { PERSON_PAPER_KINDS, paperKindLabel } from "@/lib/construction/papers";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { groupPeople, isFixedPay, khoiLabel, khoiTone, resolveKhoi, watchKindLabel } from "@/lib/construction/khoi";
import { canReviewAttendance } from "@/lib/construction/duties";
import { OT_BASE_GUIDE, OT_POLICY_GUIDE, PAY_CHECKS, PAY_FIELDS, payChecklist, payExplain, payFieldUsed, payMonthHints, type PayExplain, type PayFieldId } from "@/lib/construction/pay-guide";
import { PaperCapture } from "@/components/manage/PaperCapture";
import { fileOpenHref } from "@/lib/storage/href";
import { claimPhotoHref } from "@/lib/construction/claim-photo";
import { ChoiceButtons } from "@/components/ui/ChoiceButtons";
import { GpsFailList, type GpsFailRow } from "@/components/manage/MonthClock";
import { DeskTabs } from "@/components/ui/DeskTabs";
import { askConfirm } from "@/components/ui/ConfirmHost";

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
  phoneAllow?: number;
  p3Pay?: number;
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
type StaffSum = { id: string; name: string; khoi: string; workDays: number; halfDays: number; saturday: number; sunday: number; restDays: number; otHours: number; extraDays: number; pendingHours: number; missingDays: number; missingKhoi: boolean };
type Claim = { id: string; worker_id: string; work_date: string; kind: string; note: string; time_from: string | null; time_to: string | null; hours: number; status: string; photo_1?: string | null; photo_2?: string | null };
type MonthPack = { message?: string; closed?: boolean; canEdit?: boolean; staffSummary?: StaffSum[]; claims?: Claim[]; sql?: string; seeGps?: boolean; gpsFails?: GpsFailRow[] };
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
  setup?: Partial<Setup>;
};
type Setup = {
  field1: number;
  field2: number;
  field3: number;
  probationDays: number;
  standardDays: number;
  mealCap: number;
  bhxhFloor: number;
  hoursPerDay: number;
  bhxhWorker: number;
  bhxhCompany: number;
  selfDeduct: number;
  dependentDeduct: number;
  fieldOnExtra: boolean;
};
type Draft = { khoi: string; contractType: string; p1: number; probationSalary: number; probationEnd: string; dailyRate: number; fieldDaily: number; camp: boolean };

const money = (value: number) => new Intl.NumberFormat("vi-VN").format(Math.round(value || 0));
const field = "field text-sm";
const KHOI_PICK = [
  ["quan_tri", "Khối quản trị"],
  ["ky_thuat", "Khối kỹ thuật"],
  ["van_phong", "Khối văn phòng"],
  ["cong_nhan", "Khối công nhân"],
] as const;
const CONTRACT_PICK = [
  ["OFFICIAL", "Chính thức", "Lương 3P: P1, phụ cấp, P3. Có BHXH, thuế lũy tiến."],
  ["PROBATION", "Thử việc", "Một mức lương thử việc. Không BHXH. Trừ 10% thuế nếu không có cam kết 08."],
  ["SEASONAL", "Thời vụ", "Trả theo ngày công. Không BHXH. Trừ 10% thuế nếu không có cam kết 08."],
] as const;

function readDraft(form: HTMLFormElement): Draft {
  const data = new FormData(form);
  const num = (name: string) => Number(data.get(name)) || 0;
  return {
    khoi: String(data.get("khoi") || ""),
    contractType: String(data.get("contract_type") || ""),
    p1: num("p1"),
    probationSalary: num("probation_salary"),
    probationEnd: String(data.get("probation_end") || ""),
    dailyRate: num("daily_rate"),
    fieldDaily: num("field_daily"),
    camp: data.get("camp") === "on",
  };
}

export function PeopleBoard({ mode = "all" }: { mode?: "all" | "luong" }) {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("tab");
  const [canMonth, setCanMonth] = useState(false);
  const [accessReady, setAccessReady] = useState(false);
  const tab = mode === "luong" || asked === "luong" ? "luong" : asked === "cham-cong" && (!accessReady || canMonth) ? "cham-cong" : "ho-so";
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
  const [open, setOpen] = useState<"ho-so" | "luong" | "watch" | "cong" | "">("");
  const [shut, setShut] = useState<Record<string, boolean>>({});
  const [staffSummary, setStaffSummary] = useState<StaffSum[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [gpsFails, setGpsFails] = useState<GpsFailRow[]>([]);
  const [pendingClaims, setPendingClaims] = useState(0);
  const [canCloseMonth, setCanCloseMonth] = useState(false);
  const [monthClosed, setMonthClosed] = useState(false);
  const [restWorker, setRestWorker] = useState("");
  const [restDate, setRestDate] = useState("");
  const [sundayDate, setSundayDate] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [paperFiles, setPaperFiles] = useState<Record<string, string>>({});
  const [setup, setSetup] = useState<Setup>({
    field1: 150_000,
    field2: 200_000,
    field3: 300_000,
    probationDays: 60,
    standardDays: 26,
    mealCap: 1_200_000,
    bhxhFloor: 5_310_000,
    hoursPerDay: 8,
    bhxhWorker: 0.105,
    bhxhCompany: 0.215,
    selfDeduct: 15_500_000,
    dependentDeduct: 6_200_000,
    fieldOnExtra: true,
  });

  async function load(month = period, force = false) {
    const entry = await getJson(`/api/payroll?period=${month}`, force);
    const body = entry.body as Pack;
    if (!entry.ok) {
      setMessage(body.message || "Không tải được hồ sơ lương.");
      return false;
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
    if (body.setup) setSetup((old) => ({ ...old, ...body.setup }));
    setMessage(body.sql || "");
    return true;
  }

  async function loadMonth(month = period, force = false) {
    const entry = await getJson(`/api/attendance/month?period=${month}`, force);
    const body = entry.body as MonthPack;
    if (!entry.ok) {
      if (entry.status === 403) return;
      setMessage(body.message || "Không tải được tổng kết chấm công.");
      return;
    }
    setStaffSummary(body.staffSummary || []);
    setClaims(body.claims || []);
    setGpsFails(body.seeGps ? body.gpsFails || [] : []);
    setPendingClaims((body.claims || []).filter((row) => row.status === "cho").length);
    setCanCloseMonth(Boolean(body.canEdit));
    setMonthClosed(Boolean(body.closed));
    if (body.sql) setMessage(body.sql);
  }

  useEffect(() => {
    const boot = window.setTimeout(() => {
      void load();
      void getJson("/api/auth/session").then((entry) => {
        const body = (entry.body || {}) as { app_role?: string; duties?: string[] };
        const allowed = canReviewAttendance(body.app_role || "", Array.isArray(body.duties) ? body.duties : []);
        setCanMonth(allowed);
        setAccessReady(true);
        if (allowed) void loadMonth();
      }).catch(() => setAccessReady(true));
    }, 0);
    return () => window.clearTimeout(boot);
    // Boot once; month changes reload from the month input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    const reloaded = await load(period, true);
    if (reloaded === false) return body as { code?: string };
    const saved = payload.kind === "month_input" ? "Đã lưu tháng."
      : payload.kind === "safety" || payload.kind === "safety_file" ? "Đã lưu giấy."
      : payload.kind === "confirm_official" ? "Đã chuyển chính thức."
      : payload.kind === "calc" ? "Đã tính lương."
      : payload.kind === "lock" ? "Đã chốt lương."
      : payload.kind === "unlock" ? "Đã mở khóa."
      : "Đã lưu hồ sơ.";
    setMessage(typeof body.message === "string" && body.message ? body.message : saved);
    return body as { code?: string };
  }

  function openTab(next: "ho-so" | "cham-cong" | "luong") {
    setOpen("");
    setPicked("");
    router.replace(next === "ho-so" ? "/people" : next === "cham-cong" ? "/people?tab=cham-cong" : "/people?tab=luong");
    if (next === "cham-cong" || (next === "luong" && canMonth)) void loadMonth(period, true);
  }

  async function closeMonth() {
    if (!(await askConfirm(`Chốt tháng ${period}?`))) return;
    setBusy(true);
    const response = await fetch("/api/attendance/month", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "close", period }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không chốt được tháng.");
      return;
    }
    invalidate("/api/attendance/month");
    invalidate("/api/payroll");
    await loadMonth(period, true);
    await load(period, true);
  }

  async function reviewClaim(id: string, status: "nhan" | "khong", extra: Record<string, unknown> = {}) {
    setBusy(true);
    const response = await fetch("/api/attendance/claims", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "review", id, status, ...extra }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      if (String(body.message || "").includes("admin đã sửa") && extra.confirm_edit !== true && await askConfirm("Ngày này đã sửa tay. Đè giờ?")) {
        await reviewClaim(id, status, { ...extra, confirm_edit: true });
        return;
      }
      setMessage(body.message || "Không duyệt được.");
      return;
    }
    invalidate("/api/attendance/month");
    invalidate("/api/payroll");
    await loadMonth(period, true);
    await load(period, true);
  }

  async function markRest() {
    setBusy(true);
    const response = await fetch("/api/attendance/month", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "rest", worker_id: restWorker, rest_date: restDate, sunday_date: sundayDate }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không ghi được nghỉ bù.");
      return;
    }
    invalidate("/api/attendance/month");
    invalidate("/api/payroll");
    await loadMonth(period, true);
    await load(period, true);
  }

  const shown = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("vi");
    const rows = people.map((person) => ({ ...person, khoi: resolveKhoi(person) }));
    if (!needle) return rows;
    return rows.filter((person) => `${person.name} ${person.role} ${person.phone}`.toLocaleLowerCase("vi").includes(needle));
  }, [people, query]);
  const groups = useMemo(() => groupPeople(shown), [shown]);
  const monthGroups = useMemo(() => groupPeople(staffSummary), [staffSummary]);
  const person = shown.find((row) => row.id === picked) || null;
  const monthPerson = staffSummary.find((row) => row.id === picked) || null;

  function openPerson(id: string, next: "ho-so" | "luong" | "cong") {
    setPicked(id);
    setOpen(next);
  }

  function toggleGroup(id: string) {
    setShut((current) => ({ ...current, [id]: !current[id] }));
  }

  return (
    <div className="space-y-3">
      {mode === "all" ? (
        <div role="tablist" className="desk-tabs ledger-tabs">
          {([["ho-so", "Hồ Sơ Nhân Sự"], ...(canMonth || (!accessReady && asked === "cham-cong") ? [["cham-cong", "Chấm công tháng"] as const] : []), ["luong", "Tính lương tháng"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "is-on" : ""} onClick={() => openTab(id)}>{label}</button>
          ))}
        </div>
      ) : null}
      {watch.length ? (
        <button type="button" className="flex min-h-11 w-full items-center justify-between rounded-2xl bg-[#FFF7ED] px-4 text-left text-sm font-semibold text-[#9A3412] ring-1 ring-[#FDBA74]" onClick={() => setOpen("watch")}>
          <span>Cần xem</span>
          <span>{watch.length}</span>
        </button>
      ) : null}
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      {tab !== "ho-so" ? (
        <div className="grid gap-2 lg:grid-cols-[12rem_1fr_auto]">
          <input type="month" className={field} value={period} onChange={(event) => { const next = event.target.value; setPeriod(next); void load(next, true); if (canMonth) void loadMonth(next, true); }} />
          <p className="self-center text-sm">{tab === "luong" ? (closed ? <>Tổng thực lĩnh <b>{money(total)} đ</b>{journal ? ` · Đã ghi ${journal}` : ""}</> : <>Tổng thực lĩnh hiện sau khi chốt công</>) : <>Tổng kết tháng {period}</>}{closed || monthClosed ? " · Công đã chốt" : " · Chưa chốt công"}{pendingClaims ? ` · ${pendingClaims} yêu cầu chờ duyệt` : ""}{locked ? " · Kỳ đã khóa" : ""}</p>
          {canCloseMonth && !monthClosed ? <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy} onClick={() => void closeMonth()}>Chốt tháng</button> : null}
        </div>
      ) : null}
      {tab === "luong" && !closed ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">Chốt chấm công tháng trước khi tính lương.</p> : null}
      {tab === "luong" ? (
        <div className="phone-actions flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy || !canRun || !closed || locked} onClick={() => void send({ kind: "calc", period })}>Tính lương</button>
          {canLock && !locked ? <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy} onClick={() => void send({ kind: "lock", period })}>Chốt lương</button> : null}
          {locked ? <p className="self-center text-sm text-slate-600">Kỳ này đã khóa.</p> : null}
          {locked && actor === "superadmin" ? <button type="button" className="btn btn-secondary min-h-12 w-full" disabled={busy} onClick={() => {
            const note = window.prompt("Lý do mở khóa") || "";
            if (note.trim()) void send({ kind: "unlock", period, note });
          }}>Mở khóa</button> : null}
          <a className="btn btn-secondary min-h-12 w-full" href={`/api/payroll/xlsx?period=${encodeURIComponent(period)}`}>Tải Excel</a>
          {canPost && !journal ? (
            <button type="button" disabled={busy || total <= 0} className="btn btn-primary min-h-12 w-full" onClick={async () => {
              if (!(await askConfirm(`Ghi lương ${period} vào sổ cái, Nợ 642 Có 334?`))) return;
              void send({ kind: "post", period }).then((result) => {
                if (result && result.code) setMessage(`Đã ghi ${result.code}. Xem ở Ghi sổ.`);
              });
            }}>Ghi lương vào sổ cái</button>
          ) : null}
        </div>
      ) : null}
      {tab === "cham-cong" ? (
        <>
          <a className="btn btn-secondary min-h-12 w-full" href={`/api/attendance/month/xlsx?period=${encodeURIComponent(period)}`}>Tải Excel</a>
          {gpsFails.length ? <GpsFailList rows={gpsFails} /> : null}
          <DeskTabs tabs={["Danh sách", "Chờ duyệt", ...(canCloseMonth && !monthClosed ? ["Nghỉ bù"] : [])]}>
            <div className="clock-split">
              <div className="clock-split-list">
                <p className="mb-2 text-sm font-semibold text-[#9A3412]">Danh sách</p>
                {monthGroups.length ? monthGroups.map((group) => (
                  <KhoiBlock key={group.id || "none"} id={group.id} label={group.label} count={group.people.length} shut={Boolean(shut[`m-${group.id}`])} onToggle={() => toggleGroup(`m-${group.id}`)}>
                    <MonthTable rows={group.people} onOpen={(id) => openPerson(id, "cong")} />
                  </KhoiBlock>
                )) : <p className="text-sm text-slate-500">Chưa có tổng kết chấm công tháng này.</p>}
              </div>
              <div className="clock-split-detail max-lg:hidden">
                <p className="mb-2 text-sm font-semibold text-[#9A3412]">Thông tin</p>
                <p className="rounded-2xl bg-white px-3 py-3 text-sm text-slate-600 ring-1 ring-slate-200">Chọn một người trong danh sách để mở thông tin tháng.</p>
              </div>
            </div>
            <ClaimTable claims={claims.filter((row) => row.status === "cho")} names={new Map(staffSummary.map((row) => [row.id, row.name]))} busy={busy} closed={monthClosed || !canCloseMonth} onReview={reviewClaim} />
            {canCloseMonth && !monthClosed ? (
              <div className="grid gap-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200 lg:grid-cols-[1fr_10rem_10rem_auto]">
                <select className={field} value={restWorker} onChange={(event) => setRestWorker(event.target.value)} aria-label="Người nghỉ bù">
                  <option value="">Chọn người</option>
                  {staffSummary.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
                </select>
                <input type="date" className={field} value={restDate} onChange={(event) => setRestDate(event.target.value)} aria-label="Ngày nghỉ bù" />
                <input type="date" className={field} value={sundayDate} onChange={(event) => setSundayDate(event.target.value)} aria-label="Chủ nhật đã làm" />
                <button type="button" className="btn btn-primary min-h-12 w-full" disabled={busy || !restWorker} onClick={() => void markRest()}>Nghỉ bù</button>
              </div>
            ) : null}
          </DeskTabs>
        </>
      ) : (
        <>
          <input className={field} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm người" aria-label="Tìm người" />
          {groups.length ? groups.map((group) => (
            <KhoiBlock key={group.id || "none"} id={group.id} label={group.label} count={group.people.length} shut={Boolean(shut[group.id || "none"])} onToggle={() => toggleGroup(group.id || "none")}>
              <PersonTable rows={group.people} pay={tab === "luong"} closed={closed} onOpen={(id) => openPerson(id, tab === "luong" ? "luong" : "ho-so")} />
            </KhoiBlock>
          )) : <p className="text-sm text-slate-500">Chưa có nhân sự.</p>}
        </>
      )}
      {open === "watch" ? (
        <Sheet title="Cần xem" message={message} onClose={() => setOpen("")}>
          <div className="phone-table overflow-x-auto rounded-2xl ring-1 ring-slate-200">
            <table className="w-full text-left text-sm">
              <thead><tr className="bg-[#9A3412] text-xs uppercase tracking-wide text-white"><th className="px-3 py-2">Loại</th><th className="px-3 py-2">Nội dung</th></tr></thead>
              <tbody>
                {watch.map((item, at) => (
                  <tr key={`${item.kind}-${item.text}`} className={`border-b border-slate-200 ${at % 2 ? "bg-slate-50" : "bg-white"}`}>
                    <td className="w-36 px-3 py-2 font-semibold text-[#9A3412]" data-label="Loại">{watchKindLabel(item.kind)}</td>
                    <td className="px-3 py-2 text-slate-800" data-label="Nội dung">{item.text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Sheet>
      ) : null}
      {open === "ho-so" && person ? (
        <Sheet title={person.name} message={message} onClose={() => setOpen("")}>
          <PersonForm
            key={person.id}
            person={person}
            canEdit={canEdit}
            canEditSafety={canEditSafety}
            canSeeSafety={canSeeSafety}
            busy={busy}
            setup={setup}
            paperFiles={paperFiles}
            setPaperFiles={setPaperFiles}
            send={send}
          />
        </Sheet>
      ) : null}
      {open === "luong" && person ? (
        <Sheet title={`${person.name} · ${period}`} message={message} onClose={() => setOpen("")}>
          <PaySheet key={person.id} person={person} period={period} canRun={canRun} locked={locked} closed={closed} busy={busy} setup={setup} send={send} />
        </Sheet>
      ) : null}
      {open === "cong" && monthPerson ? (
        <Sheet title={`${monthPerson.name} · ${period}`} message={message} onClose={() => setOpen("")}>
          <Area title="CHẤM CÔNG THÁNG">
            <div className="phone-table overflow-x-auto rounded-2xl ring-1 ring-slate-200">
              <table className="w-full text-left text-sm">
                <thead><tr className="bg-[#9A3412] text-xs uppercase tracking-wide text-white"><th className="px-3 py-2">Chỉ số</th><th className="px-3 py-2">Số</th></tr></thead>
                <tbody>
                  {[
                    ["Khối", khoiLabel(monthPerson.khoi)],
                    ["Công", isFixedPay(monthPerson.khoi) ? "Lương cố định" : String(monthPerson.workDays)],
                    ["Nửa công", String(monthPerson.halfDays)],
                    ["Thứ 7", String(monthPerson.saturday)],
                    ["Chủ nhật", String(monthPerson.sunday)],
                    ["Nghỉ bù", String(monthPerson.restDays)],
                    ["Làm thêm", String(monthPerson.otHours)],
                    ["Ngày thêm", String(monthPerson.extraDays)],
                    ["Chờ duyệt", String(monthPerson.pendingHours)],
                    ["Thiếu chấm", String(monthPerson.missingDays)],
                  ].map(([label, value], at) => (
                    <tr key={label} className={`border-b border-slate-200 ${at % 2 ? "bg-slate-50" : "bg-white"}`}>
                      <td className="px-3 py-2 font-semibold text-slate-700" data-label="Chỉ số">{label}</td>
                      <td className="px-3 py-2 font-semibold text-slate-950" data-label="Số">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Area>
        </Sheet>
      ) : null}
    </div>
  );
}

function KhoiBlock({ id, label, count, shut, onToggle, children }: { id: string; label: string; count: number; shut: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
      <button type="button" className={`flex min-h-12 w-full items-center justify-between px-3 py-2 text-left text-sm font-bold uppercase tracking-wide ${khoiTone(id)}`} aria-expanded={!shut} onClick={onToggle}>
        <span>{label} · {count}</span>
        <span>{shut ? "Xổ ra" : "Thu vào"}</span>
      </button>
      {shut ? null : children}
    </section>
  );
}

function Explain({ item }: { item: PayExplain }) {
  return (
    <details className="mt-2 rounded-xl bg-slate-50 text-sm ring-1 ring-slate-200">
      <summary className="flex min-h-12 cursor-pointer items-center px-3 font-semibold text-[#9A3412]">Giải thích: {item.title}</summary>
      <dl className="space-y-2 px-3 pb-3">
        {item.rows.map(([label, text]) => (
          <div key={label}>
            <dt className="font-bold text-slate-800">{label}</dt>
            <dd className="text-slate-700">{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function Area({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
      <h3 className="bg-[#9A3412] px-3 py-2 text-sm font-bold uppercase tracking-wide text-white">{title}</h3>
      <div className="space-y-2 bg-white p-3">{children}</div>
    </section>
  );
}

function Sheet({ title, message, onClose, children }: { title: string; message?: string; onClose: () => void; children: ReactNode }) {
  const saved = Boolean(message && message.startsWith("Đã"));
  async function requestClose() {
    if (!(await askConfirm("Đóng cửa sổ này?"))) return;
    onClose();
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-2 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title} onClick={() => void requestClose()}>
      <div className="flex max-h-[94dvh] w-full max-w-6xl flex-col rounded-2xl bg-white" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 rounded-t-2xl bg-[#9A3412] px-4 py-3">
          <h2 className="text-base font-bold uppercase tracking-wide text-white">{title}</h2>
          <button type="button" className="min-h-11 px-3 text-sm font-semibold text-white" onClick={() => void requestClose()}>Đóng</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {message ? <p className={`mb-3 rounded-2xl px-4 py-3 text-sm ring-1 ${saved ? "bg-emerald-50 text-emerald-900 ring-emerald-200" : "bg-amber-50 text-amber-900 ring-amber-200"}`}>{message}</p> : null}
          {children}
        </div>
      </div>
    </div>
  );
}

function PersonForm({ person, canEdit, canEditSafety, canSeeSafety, busy, setup, paperFiles, setPaperFiles, send }: {
  person: Person;
  canEdit: boolean;
  canEditSafety: boolean;
  canSeeSafety: boolean;
  busy: boolean;
  setup: Setup;
  paperFiles: Record<string, string>;
  setPaperFiles: (value: Record<string, string>) => void;
  send: (payload: Record<string, unknown>) => Promise<unknown>;
}) {
  const khoi = resolveKhoi(person);
  const [draft, setDraft] = useState<Draft>(() => ({
    khoi,
    contractType: person.contractType || "",
    p1: Number(person.p1) || 0,
    probationSalary: Number(person.probationSalary) || 0,
    probationEnd: person.probationEnd || "",
    dailyRate: Number(person.dailyRate) || 0,
    fieldDaily: Number(person.fieldDaily) || 0,
    camp: Boolean(person.camp),
  }));
  const missing = payChecklist(draft);
  const explain = payExplain(setup);
  const explainOf: Partial<Record<PayFieldId, PayExplain>> = { p1: explain.p1, meal: explain.meal, p3: explain.p3, dependents: explain.dependents };
  const payBox = (id: PayFieldId) => {
    const item = PAY_FIELDS.find((row) => row.id === id)!;
    const value = { p1: person.p1, meal: person.meal, field_daily: person.fieldDaily, phone_pay: person.phonePay, responsibility: person.responsibility, p3: person.p3, probation_salary: person.probationSalary, daily_rate: person.dailyRate, dependents: person.dependents }[id];
    const more = explainOf[id];
    return (
      <div key={id} className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
        <label className="block">
          <span className="field-label">{item.label} <span className="font-normal text-slate-500">({item.unit})</span></span>
          <input name={id} type="number" min="0" inputMode="numeric" defaultValue={value} className={`${field} mt-1`} disabled={!canEdit} />
          <span className="mt-1 block text-xs text-slate-600">{item.hint(setup)}</span>
        </label>
        {more ? <Explain item={more} /> : null}
      </div>
    );
  };
  const group = (title: string, contract: string, ids: PayFieldId[], extra?: ReactNode) => {
    const used = ids.some((id) => payFieldUsed(id, draft.contractType));
    return (
      <section className={`rounded-2xl p-3 ring-1 ${used ? "bg-orange-50 ring-[#9A3412]" : "bg-slate-50 opacity-60 ring-slate-200"}`}>
        <h4 className="text-sm font-bold uppercase tracking-wide text-slate-800">{title}</h4>
        <p className="mb-2 text-xs text-slate-600">{used ? `Đang dùng: điền các ô này.` : `Chỉ dùng cho hợp đồng ${contract}. Để 0 nếu không dùng.`}</p>
        <div className="grid gap-2 lg:grid-cols-3">{ids.map(payBox)}{extra}</div>
      </section>
    );
  };
  return (
    <form key={person.id} onChange={(event) => setDraft(readDraft(event.currentTarget))} onSubmit={(event) => {
      event.preventDefault();
      const form = event.currentTarget;
      void (async () => {
      if (!(await askConfirm("Lưu hồ sơ người này?"))) return;
      const data = new FormData(form);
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
      })();
    }}>
      <p className="text-sm text-slate-600">{person.role || "Chưa ghi việc"}{person.phone ? ` · ${person.phone}` : ""} · {khoiLabel(khoi)}</p>
      <div className="mt-3">
        <DeskTabs tabs={["VIỆC", "HỢP ĐỒNG", "LƯƠNG", "GIẤY TỜ"]}>
          <Area title="VIỆC">
          <div className="grid gap-2 lg:grid-cols-2">
            <label className="block lg:col-span-2"><span className="field-label">Khối</span>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {KHOI_PICK.map(([id, label]) => (
                  <label key={id} className="flex min-h-11 items-center gap-2 rounded-xl bg-slate-50 px-3"><input type="radio" name="khoi" value={id} defaultChecked={khoi === id} disabled={!canEdit} />{label}</label>
                ))}
              </div>
              <span className="mt-1 block text-xs text-slate-600">Khối quản trị nhận đủ lương tháng, không lưu động, không làm thêm. Khối kỹ thuật không ở camp nhận lưu động theo ngày công trường.</span>
            </label>
            <input type="hidden" name="pay_kind" value={person.payKind} />
            <input type="hidden" name="base_pay" value={person.basePay} />
            <input type="hidden" name="standard_days" value={person.standardDays} />
            <label className="text-sm text-slate-500">Ngày vào làm<input name="started_on" type="date" defaultValue={person.startedOn} className={field} disabled={!canEdit} /></label>
            <input name="dossier_note" defaultValue={person.dossier} placeholder="Vị trí, ghi chú" className={`${field} lg:col-span-2`} disabled={!canEdit} />
          </div>
          </Area>
          <Area title="HỢP ĐỒNG">
          <div className="grid gap-2 lg:grid-cols-3">
            {CONTRACT_PICK.map(([id, label, hint]) => (
              <label key={id} className="flex min-h-12 items-start gap-2 rounded-xl bg-slate-50 px-3 py-2"><input type="radio" name="contract_type" value={id} defaultChecked={person.contractType === id} disabled={!canEdit} className="mt-1" /><span><b className="block">{label}</b><span className="text-xs text-slate-600">{hint}</span></span></label>
            ))}
            <label className="text-sm text-slate-500">Hết thử việc<input name="probation_end" type="date" defaultValue={person.probationEnd} className={field} disabled={!canEdit} /><span className="mt-1 block text-xs text-slate-600">Chỉ điền khi thử việc. Thường {setup.probationDays} ngày sau ngày vào làm.</span></label>
            {canEdit && person.contractType === "PROBATION" ? (
              <button type="button" className="btn btn-secondary min-h-11" disabled={busy} onClick={() => void (async () => { if (!(await askConfirm("Chuyển người này sang chính thức?"))) return; void send({ kind: "confirm_official", worker_id: person.id }); })()}>Chuyển chính thức</button>
            ) : null}
          </div>
          </Area>
          <Area title="LƯƠNG">
          <div className="space-y-3">
            <div className={`rounded-2xl px-4 py-3 text-sm ring-1 ${missing.length ? "bg-amber-50 text-amber-900 ring-amber-200" : "bg-emerald-50 text-emerald-900 ring-emerald-200"}`}>
              <p className="font-bold">Cần điền để tính đúng</p>
              {missing.length ? <ul className="mt-1 list-disc pl-5">{missing.map((line) => <li key={line}>{line}</li>)}</ul> : <p className="mt-1">Đã đủ ô bắt buộc. Kiểm tra lại số rồi chọn ngày hiệu lực và bấm Lưu hồ sơ.</p>}
              <p className="mt-2 text-xs">Cách điền: chọn Khối ở tab Việc, chọn Loại hợp đồng ở tab Hợp đồng, rồi điền nhóm ô có viền cam bên dưới. Nhóm mờ không dùng cho người này. Mọi số tiền nhập số đồng, không dấu chấm.</p>
            </div>
            {group("Chính thức · 3P", "chính thức", ["p1", "meal", "phone_pay", "responsibility", "p3", "dependents"], (
            <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200 lg:col-span-3">
              <span className="field-label">{explain.field.title} <span className="font-normal text-slate-500">(đ/ngày)</span></span>
              <div className="mt-1 grid grid-cols-3 gap-2">
                {[setup.field1, setup.field2, setup.field3].map((level, at) => (
                  <label key={`${at}-${level}`} className="flex min-h-12 items-center gap-2 rounded-xl bg-slate-50 px-3 text-sm"><input type="radio" name="field_pick" defaultChecked={Number(person.fieldDaily) === level} disabled={!canEdit} onChange={() => {
                    const box = document.getElementById(`field-daily-${person.id}`) as HTMLInputElement | null;
                    if (box) box.value = String(level);
                  }} /><span>Mức {at + 1}<b className="block">{money(level)}</b></span></label>
                ))}
              </div>
              <input id={`field-daily-${person.id}`} name="field_daily" type="number" min="0" inputMode="numeric" defaultValue={person.fieldDaily} aria-label="Lưu động mỗi ngày" className={`${field} mt-2`} disabled={!canEdit} />
              <span className="mt-1 block text-xs text-slate-600">{PAY_FIELDS.find((row) => row.id === "field_daily")!.hint(setup)} Bấm một mức có sẵn hoặc gõ số khác. Không đi công trường thì để 0.</span>
              <Explain item={explain.field} />
            </div>
            ))}
            {group("Thử việc", "thử việc", ["probation_salary"])}
            {group("Thời vụ", "thời vụ", ["daily_rate"])}
            <section className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              <h4 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-800">Chỗ ở, bảo hiểm, thuế</h4>
              <div className="grid gap-2 lg:grid-cols-3">
                {([["camp", person.camp, PAY_CHECKS.camp, explain.camp], ["bhxh", person.bhxh, PAY_CHECKS.bhxh, explain.bhxh], ["ck08", person.ck08, PAY_CHECKS.ck08, explain.ck08]] as const).map(([name, on, hint, more]) => (
                  <div key={name} className="rounded-xl bg-slate-50 p-2">
                    <label className="flex min-h-12 items-start gap-2 px-1 py-2 text-sm"><input type="checkbox" name={name} defaultChecked={on} disabled={!canEdit} className="mt-1" /><span>{hint}</span></label>
                    <Explain item={more} />
                  </div>
                ))}
              </div>
            </section>
            <section className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              <h4 className="text-sm font-bold uppercase tracking-wide text-slate-800">Làm thêm giờ</h4>
              <p className="mb-2 text-xs text-slate-600">Không có thỏa thuận riêng thì để Theo cài đặt ở cả hai dòng. Thử việc và thời vụ luôn tính đơn giá từ lương thử việc hoặc đơn giá ngày. Khối quản trị không tính làm thêm.</p>
              <span className="field-label">Hệ số làm thêm</span>
              <div className="mt-1 grid gap-2 lg:grid-cols-4">
                {OT_POLICY_GUIDE.map((item) => (
                  <label key={item.id || "setup"} className="flex min-h-12 items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm"><input type="radio" name="ot_policy" value={item.id} defaultChecked={(person.otPolicy || "") === item.id} disabled={!canEdit} className="mt-1" /><span><b className="block">{item.label}</b><span className="text-xs text-slate-600">{item.hint}</span></span></label>
                ))}
              </div>
              <Explain item={explain.ot_policy} />
              <span className="field-label mt-3 block">Nền đơn giá giờ</span>
              <div className="mt-1 grid gap-2 lg:grid-cols-5">
                {OT_BASE_GUIDE.map((item) => (
                  <label key={item.id || "setup"} className="flex min-h-12 items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm"><input type="radio" name="ot_base" value={item.id} defaultChecked={(person.otBase || "") === item.id} disabled={!canEdit} className="mt-1" /><span><b className="block">{item.label}</b><span className="text-xs text-slate-600">{item.hint}</span></span></label>
                ))}
              </div>
              <Explain item={explain.ot_base} />
            </section>
            <label className="block rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              <span className="field-label">Ngày hiệu lực</span>
              <input name="effective_on" type="date" defaultValue={todayInHoChiMinh()} className={`${field} mt-1`} disabled={!canEdit} />
              <span className="mt-1 block text-xs text-slate-600">Mức lương mới tính từ ngày này. Ngày trước vẫn giữ mức cũ. Tháng đổi mức giữa chừng chia theo số ngày. Sửa nhầm thì chọn lại đúng ngày cũ.</span>
            </label>
            {draft.contractType ? null : (
              <label className="block rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                <span className="field-label">Lương cũ <span className="font-normal text-slate-500">({person.payKind === "ngay" ? "đ/ngày" : "đ/tháng"})</span></span>
                <input name="base_pay_show" type="number" min="0" inputMode="numeric" defaultValue={person.basePay} className={`${field} mt-1`} disabled={!canEdit} onChange={(event) => {
                  const hidden = event.currentTarget.form?.elements.namedItem("base_pay") as HTMLInputElement | null;
                  if (hidden) hidden.value = event.currentTarget.value;
                }} />
                <span className="mt-1 block text-xs text-slate-600">Chỉ dùng khi chưa chọn loại hợp đồng. Nên chọn loại hợp đồng và điền nhóm ô phía trên để tính đủ phụ cấp, BHXH, thuế.</span>
              </label>
            )}
          </div>
          </Area>
          <Area title="GIẤY TỜ">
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
                    <button type="button" className="btn btn-secondary min-h-11" disabled={busy} onClick={() => void (async () => {
                      if (!(await askConfirm("Lưu giấy này?"))) return;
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
                    })()}>Thêm giấy</button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
          </Area>
        </DeskTabs>
      </div>
      {canEdit ? <button disabled={busy} className="btn btn-primary mt-3 min-h-11">Lưu hồ sơ</button> : null}
    </form>
  );
}

function PaySheet({ person, period, canRun, locked, closed, busy, setup, send }: { person: Person; period: string; canRun: boolean; locked: boolean; closed: boolean; busy: boolean; setup: Setup; send: (payload: Record<string, unknown>) => Promise<unknown> }) {
  const prefix = "pay";
  const fixed = isFixedPay(person.khoi);
  const hints = payMonthHints(setup);
  const vnd = (value?: number) => `${money(value || 0)} đ`;
  const parts: [string, string][] = person.contractType
    ? ([
        ["Lương theo công", person.base],
        ["Ăn ca", person.mealPay],
        ["Lưu động", person.fieldPay],
        ["Điện thoại, trách nhiệm", person.phoneAllow],
        ["P3 × K", person.p3Pay],
        ["Làm thêm", person.overtime],
        ["Thưởng", person.bonus],
      ] as [string, number | undefined][]).filter(([, value]) => Number(value) > 0).map(([label, value]) => [label, vnd(value)])
    : [["Lương theo công", vnd(person.base)], ["Làm thêm", vnd(person.overtime)], ["Thưởng", vnd(person.bonus)]];
  const monthBox = (key: keyof typeof hints, label: string, id: string, value: number, step = "1") => (
    <label className="block rounded-xl bg-white p-3 text-sm ring-1 ring-slate-200">
      <span className="field-label">{label}</span>
      <input id={`${prefix}-${id}-${person.id}`} className={`${field} mt-1`} type="number" min="0" step={step} inputMode="decimal" defaultValue={value} disabled={!canRun || locked} />
      <span className="mt-1 block text-xs text-slate-600">{hints[key]}</span>
    </label>
  );
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">{person.role || "Chưa ghi việc"} · {khoiLabel(person.khoi)}</p>
      <Area title="KẾT QUẢ LƯƠNG">
        <div className="phone-table overflow-x-auto rounded-2xl ring-1 ring-slate-200">
          <table className="w-full text-left text-sm">
            <thead><tr className="bg-[#9A3412] text-xs uppercase tracking-wide text-white"><th className="px-3 py-2">Chỉ số</th><th className="px-3 py-2">Số</th></tr></thead>
            <tbody>
              {[
                ["Công", fixed ? "Lương cố định" : String(person.dayUnits)],
                ...parts,
                ["Gross · tổng thu nhập", vnd(person.gross || person.base)],
                ["BHXH người lao động", vnd(person.bhxhWorker)],
                ["Thuế thu nhập", vnd(person.tax)],
                ["Tạm ứng và trừ", vnd((person.advance || 0) + (person.deduction || 0))],
                ["Thực lĩnh", closed ? vnd(person.net) : "Chốt công tháng để ra thực lĩnh"],
              ].map(([label, value], at) => (
                <tr key={label} className={`border-b border-slate-200 ${at % 2 ? "bg-slate-50" : "bg-white"}`}>
                  <td className="px-3 py-2 font-semibold text-slate-700" data-label="Chỉ số">{label}</td>
                  <td className="px-3 py-2 font-semibold text-slate-950" data-label="Số">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {person.missing ? <p className="text-sm text-amber-800">Thiếu hồ sơ</p> : null}
        {fixed ? <p className="text-sm text-slate-600">Khối quản trị nhận đủ lương tháng. Chỉ sửa thưởng, tạm ứng hoặc khấu trừ khi cần.</p> : null}
      </Area>
      <Area title="ĐIỀU CHỈNH THÁNG">
      <p className="text-xs text-slate-600">Chỉ sửa số của riêng tháng {period}. Mức lương hằng tháng sửa ở Hồ sơ. Sửa xong bấm Lưu tháng, bảng phía trên tự tính lại.</p>
      <div className="grid gap-2 lg:grid-cols-3">
        {fixed ? null : (
          <>
            {monthBox("leave", "Phép có lương (ngày)", "leave", person.paidLeaveDays || 0, "0.5")}
            {monthBox("field", "Ngày hiện trường (ngày)", "field", person.fieldDays || 0, "0.5")}
            {monthBox("k", "Hệ số K", "k", person.kpiK ?? 1, "0.1")}
          </>
        )}
        {monthBox("advance", "Tạm ứng (đ)", "adv", person.advance || 0)}
        {monthBox("bonus", "Thưởng (đ)", "bonus", person.bonus || 0)}
        {monthBox("deduct", "Trừ khác (đ)", "deduct", person.deduction || 0)}
      </div>
      <button type="button" className="btn btn-primary min-h-11" disabled={busy || !canRun || locked} onClick={() => void (async () => {
        if (!(await askConfirm("Lưu tháng người này?"))) return;
        void send({
        kind: "month_input",
        worker_id: person.id,
        period,
        paid_leave_days: fixed ? 0 : (document.getElementById(`${prefix}-leave-${person.id}`) as HTMLInputElement | null)?.value,
        field_days: fixed ? 0 : (document.getElementById(`${prefix}-field-${person.id}`) as HTMLInputElement | null)?.value,
        kpi_k: fixed ? 1 : (document.getElementById(`${prefix}-k-${person.id}`) as HTMLInputElement | null)?.value,
        advance: (document.getElementById(`${prefix}-adv-${person.id}`) as HTMLInputElement | null)?.value,
        bonus: (document.getElementById(`${prefix}-bonus-${person.id}`) as HTMLInputElement | null)?.value,
        deduction: (document.getElementById(`${prefix}-deduct-${person.id}`) as HTMLInputElement | null)?.value,
      });
      })()}>Lưu tháng</button>
      </Area>
    </div>
  );
}

function PersonTable({ rows, pay, closed, onOpen }: { rows: Person[]; pay: boolean; closed: boolean; onOpen: (id: string) => void }) {
  return (
    <div className="phone-table overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="bg-slate-100 text-xs uppercase tracking-wide text-slate-700">
            <th className="px-3 py-2">Người</th>
            <th className="px-3 py-2">Việc</th>
            <th className="px-3 py-2">{pay ? "Công" : "Điện thoại"}</th>
            <th className="px-3 py-2">{pay ? "Thực lĩnh" : "Mở"}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, at) => (
            <tr key={row.id} className={`cursor-pointer border-b border-slate-200 ${at % 2 ? "bg-slate-50" : "bg-white"}`} onClick={() => onOpen(row.id)}>
              <td className="px-3 py-2 font-semibold text-slate-950" data-label="Người">{row.name}{pay && row.missing ? " · thiếu hồ sơ" : ""}</td>
              <td className="px-3 py-2 text-slate-600" data-label="Việc">{row.role || "Chưa ghi việc"}</td>
              <td className="px-3 py-2" data-label={pay ? "Công" : "Điện thoại"}>{pay ? (isFixedPay(row.khoi) ? "Lương cố định" : row.dayUnits) : (row.phone || "—")}</td>
              <td className="px-3 py-2 font-semibold text-[#9A3412]" data-label={pay ? "Thực lĩnh" : "Mở"}>{pay ? (closed ? `${money(row.net)} đ` : "Chờ chốt công") : "Mở"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MonthTable({ rows, onOpen }: { rows: StaffSum[]; onOpen: (id: string) => void }) {
  return (
    <div className="phone-table overflow-x-auto">
      <table className="w-full min-w-[44rem] text-left text-sm">
        <thead>
          <tr className="bg-slate-100 text-xs uppercase tracking-wide text-slate-700">
            <th className="px-3 py-2">Người</th>
            <th className="px-3 py-2">Công</th>
            <th className="px-3 py-2">Nửa</th>
            <th className="px-3 py-2">Thứ 7</th>
            <th className="px-3 py-2">CN</th>
            <th className="px-3 py-2">Thêm</th>
            <th className="px-3 py-2">Thiếu</th>
            <th className="px-3 py-2">Chờ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, at) => (
            <tr key={row.id} className={`cursor-pointer border-b border-slate-200 ${at % 2 ? "bg-slate-50" : "bg-white"}`} onClick={() => onOpen(row.id)}>
              <td className="px-3 py-2 font-semibold text-slate-950" data-label="Người">{row.name}{row.missingKhoi ? " · thiếu khối" : ""}</td>
              <td className="px-3 py-2" data-label="Công">{isFixedPay(row.khoi) ? "Cố định" : row.workDays}</td>
              <td className="px-3 py-2" data-label="Nửa">{row.halfDays}</td>
              <td className="px-3 py-2" data-label="Thứ 7">{row.saturday}</td>
              <td className="px-3 py-2" data-label="CN">{row.sunday}</td>
              <td className="px-3 py-2" data-label="Thêm">{row.otHours}</td>
              <td className="px-3 py-2" data-label="Thiếu">{row.missingDays}</td>
              <td className="px-3 py-2" data-label="Chờ">{row.pendingHours}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClaimTable({ claims, names, busy, closed, onReview }: { claims: Claim[]; names: Map<string, string>; busy: boolean; closed: boolean; onReview: (id: string, status: "nhan" | "khong", extra?: Record<string, unknown>) => Promise<void> }) {
  if (!claims.length) return <p className="text-sm text-slate-500">Không còn yêu cầu chờ duyệt.</p>;
  return (
    <div className="phone-table overflow-x-auto rounded-2xl ring-1 ring-slate-200">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="bg-[#9A3412] text-xs uppercase tracking-wide text-white">
            <th className="px-3 py-2">Người</th>
            <th className="px-3 py-2">Ngày</th>
            <th className="px-3 py-2">Loại</th>
            <th className="px-3 py-2">Từ</th>
            <th className="px-3 py-2">Đến</th>
            <th className="px-3 py-2">Giờ</th>
            <th className="px-3 py-2">Nội dung</th>
            <th className="px-3 py-2">Duyệt</th>
          </tr>
        </thead>
        <tbody>
          {claims.map((row, at) => (
            <tr key={`${row.id}|${row.time_from}|${row.time_to}`} className={`border-b border-slate-200 align-top ${at % 2 ? "bg-slate-50" : "bg-white"}`}>
              <td className="px-3 py-2 font-semibold" data-label="Người">{names.get(row.worker_id) || "Nhân viên"}</td>
              <td className="px-3 py-2 whitespace-nowrap" data-label="Ngày">{String(row.work_date).slice(0, 10)}</td>
              <td className="px-3 py-2" data-label="Loại">{row.kind === "lam_them" ? "Làm thêm" : "Sửa đổi"}</td>
              <td className="px-3 py-2" data-label="Từ"><input id={`from-${row.id}`} type="time" className="field" defaultValue={row.time_from || ""} disabled={closed} /></td>
              <td className="px-3 py-2" data-label="Đến"><input id={`to-${row.id}`} type="time" className="field" defaultValue={row.time_to || ""} disabled={closed} /></td>
              <td className="px-3 py-2" data-label="Giờ">{row.kind === "lam_them" ? <input id={`hours-${row.id}`} type="number" step="0.1" className="field" defaultValue={row.hours} disabled={closed} /> : "—"}</td>
              <td className="px-3 py-2 text-slate-600" data-label="Nội dung">
                <p>{row.note}</p>
                {row.kind === "sua_ngay" && (!row.time_from || !row.time_to) ? <p className="mt-1 text-amber-800">Cần đủ giờ vào (Từ) và giờ ra (Đến) mới nhận được.</p> : null}
                <ClaimPhotos photo1={row.photo_1} photo2={row.photo_2} />
              </td>
              <td className="px-3 py-2" data-label="Duyệt">
                {closed ? null : (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn btn-primary min-h-11" disabled={busy} onClick={() => {
                      const timeFrom = (document.getElementById(`from-${row.id}`) as HTMLInputElement | null)?.value || "";
                      const timeTo = (document.getElementById(`to-${row.id}`) as HTMLInputElement | null)?.value || "";
                      const hours = Number((document.getElementById(`hours-${row.id}`) as HTMLInputElement | null)?.value);
                      void onReview(row.id, "nhan", { time_from: timeFrom, time_to: timeTo, hours });
                    }}>Nhận</button>
                    <button type="button" className="btn btn-secondary min-h-11" disabled={busy} onClick={() => {
                      const note = window.prompt("Lý do không nhận") || "";
                      if (note.trim()) void onReview(row.id, "khong", { review_note: note });
                    }}>Không nhận</button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClaimPhotos({ photo1, photo2 }: { photo1?: string | null; photo2?: string | null }) {
  const urls = [photo1, photo2].map((url) => claimPhotoHref(String(url || ""))).filter(Boolean);
  if (!urls.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {urls.map((url) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          <img src={url} alt="Ảnh minh chứng" className="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200" />
        </a>
      ))}
    </div>
  );
}

function SafetyKindPick() {
  const [value, setValue] = useState<string>(PERSON_PAPER_KINDS[0] || "kham_suc_khoe");
  return <ChoiceButtons label="Loại giấy" name="safety_kind" value={value} changeLabel="Đổi loại giấy" options={PERSON_PAPER_KINDS.map((kind) => ({ id: kind, label: paperKindLabel(kind) }))} onChange={setValue} />;
}
