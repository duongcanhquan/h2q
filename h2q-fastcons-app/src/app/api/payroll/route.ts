import { NextResponse } from "next/server";
import { jsonError, readPages } from "@/lib/data/field";
import { requireAnyDuty } from "@/lib/data/people";
import { assertJournal } from "@/lib/construction/ledger";
import { payrollDate, payrollFor, payrollJournal, type PayTerms, type WorkDay } from "@/lib/construction/payroll";
import { blendPayTerms, defaultPaySetup, marksFromSetup, mergePayTerms, probationEndOn, setupFromRow } from "@/lib/construction/pay-setup";
import type { ShiftMarks } from "@/lib/construction/staff-clock";
import { staffPay, type ContractType, type PayMonth, type PayProfile } from "@/lib/construction/pay-engine";
import { claimHours, creditUnits, extraDayUnits, nightMinutes, paidLeaveOf, splitPayDays } from "@/lib/construction/month-staff";
import { loadPaySetup } from "@/lib/data/pay";
import { leaveSplit, type LeaveRow } from "@/lib/construction/leave";
import { weekdayOf } from "@/lib/construction/staff-clock";
import { canLockPayroll, canRunPayroll } from "@/lib/construction/duties";
import { isFixedPay, isKhoi, resolveKhoi } from "@/lib/construction/khoi";
import { canEditPersonPapers, canSeePayrollSafety, inferPaperKind, isPersonPaperKind, keepPaperFile, paperKindLabel, pickPaperForKind } from "@/lib/construction/papers";
import { payDaysFromAttendance, shiftCredit } from "@/lib/construction/staff-clock";
import { todayInHoChiMinh, workShift } from "@/lib/construction/rules";
import type { Json } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

const PERIOD = /^\d{4}-\d{2}$/;

type Worker = { id: string; full_name: string; role_title: string | null; phone: string | null };
type Terms = {
  worker_id: string; pay_kind: string; base_pay: number; standard_days: number; ot_weekday: number; ot_weekend: number;
  id_no: string | null; started_on: string | null; dossier_note: string | null; born_on?: string | null; address?: string | null;
  emergency_name?: string | null; emergency_phone?: string | null; khoi?: string | null; contract_type?: string | null;
  probation_end?: string | null; p1_base?: number | null; p2_meal?: number | null; p2_field_daily?: number | null;
  p2_phone?: number | null; p2_responsibility?: number | null; p3_target?: number | null; probation_salary?: number | null;
  daily_rate?: number | null; use_camp?: boolean | null; bhxh_enabled?: boolean | null; dependents?: number | null;
  has_ck08?: boolean | null; ot_policy?: string | null; ot_base?: string | null;
};
type SafetyRow = { id: string; worker_id: string; title: string; issued_on: string | null; expires_on: string | null; note: string | null; kind?: string | null; paper_no?: string | null; file_url?: string | null };
type Adjust = { worker_id: string; bonus: number; deduction: number; note: string | null };
type Stamp = { work_date: string; worker_id: string; status: string; start_time: string | null; end_time: string | null; review_status?: string | null; shift_kind?: string | null; source?: string | null; admin_edit?: boolean | null };

function missing(message: string) {
  return /schema cache|does not exist|pay_terms|pay_adjustments|pay_posts/i.test(message);
}

function termsOf(row: Terms | undefined): PayTerms {
  return {
    payKind: row?.pay_kind === "ngay" ? "ngay" : "thang",
    basePay: Math.round(Number(row?.base_pay) || 0),
    standardDays: Number(row?.standard_days) > 0 ? Number(row?.standard_days) : 26,
    otWeekday: Number.isFinite(Number(row?.ot_weekday)) ? Number(row?.ot_weekday) : 1.5,
    otWeekend: Number.isFinite(Number(row?.ot_weekend)) ? Number(row?.ot_weekend) : 2,
  };
}

function watchList(
  people: { id: string; name: string; phone: string; idNo: string; bornOn: string; startedOn: string; basePay: number; p1?: number; probationSalary?: number; dailyRate?: number; contractType?: string; probationEnd?: string; safety: { expiresOn: string; title: string }[] }[],
  papers: SafetyRow[],
  period: string,
  journal: string,
  today: string,
  safetyMissing: boolean,
  seeSafety: boolean,
) {
  const notes: { kind: string; text: string }[] = [];
  if (safetyMissing) notes.push({ kind: "sql", text: "Chưa chạy file SQL hồ sơ nhân sự, nên ngày sinh và giấy an toàn chưa hiện." });
  if (Number(today.slice(8, 10)) >= 25 && !journal) notes.push({ kind: "pay", text: `Đã tới ngày chốt lương tháng ${period}.` });
  for (const person of people) {
    const gaps = [
      person.idNo ? "" : "CCCD",
      person.phone ? "" : "điện thoại",
      person.bornOn || safetyMissing ? "" : "ngày sinh",
      person.startedOn ? "" : "ngày vào làm",
      person.p1 || person.probationSalary || person.dailyRate || person.basePay ? "" : "mức lương",
      person.safety.length || safetyMissing || !seeSafety ? "" : "giấy an toàn",
    ].filter(Boolean);
    if (gaps.length) notes.push({ kind: "file", text: `${person.name} thiếu ${gaps.join(", ")}.` });
    if (person.contractType === "PROBATION" && person.probationEnd && person.probationEnd <= today) {
      notes.push({ kind: "probation", text: `${person.name} hết thử việc ${person.probationEnd}. Xác nhận chuyển chính thức.` });
    }
    if (person.bornOn) {
      const left = daysUntilBirthday(person.bornOn, today);
      if (left === 0) notes.push({ kind: "birth", text: `${person.name} sinh nhật hôm nay.` });
      else if (left <= 7) notes.push({ kind: "birth", text: `${person.name} sinh nhật sau ${left} ngày.` });
    }
  }
  for (const paper of papers) {
    if (!paper.expires_on) continue;
    const left = daySpan(today, paper.expires_on);
    const name = people.find((person) => person.id === paper.worker_id)?.name || "Một người";
    if (left < 0) notes.push({ kind: "safety", text: `${name}: ${paper.title} đã hết hạn ${paper.expires_on}.` });
    else if (left <= 30) notes.push({ kind: "safety", text: `${name}: ${paper.title} hết hạn sau ${left} ngày.` });
  }
  return notes;
}

function daysUntilBirthday(born: string, today: string) {
  const [, month, day] = born.slice(0, 10).split("-").map(Number);
  const [year, todayMonth, todayDay] = today.split("-").map(Number);
  let next = Date.UTC(year, month - 1, day);
  const now = Date.UTC(year, todayMonth - 1, todayDay);
  if (next < now) next = Date.UTC(year + 1, month - 1, day);
  return Math.round((next - now) / 86400000);
}

function daySpan(from: string, to: string) {
  const start = Date.parse(`${from.slice(0, 10)}T00:00:00Z`);
  const end = Date.parse(`${to.slice(0, 10)}T00:00:00Z`);
  return Math.round((end - start) / 86400000);
}

function daysOf(rows: Stamp[], shift?: { khoi?: string | null; marks?: ShiftMarks }): WorkDay[] {
  if (rows.some((row) => row.review_status || row.shift_kind || row.source === "tu_cham")) {
    return payDaysFromAttendance(rows, shift);
  }
  return rows.map((row) => {
    let overtimeMinutes = 0;
    if (row.status !== "Vắng" && row.start_time && row.end_time) {
      try {
        overtimeMinutes = workShift(row.start_time, row.end_time).overtimeMinutes;
      } catch {
        overtimeMinutes = 0;
      }
    }
    return { date: row.work_date, status: row.status === "Vắng" ? "Vắng" : shiftCredit({ start: row.start_time ? String(row.start_time).slice(0, 5) : "", end: row.end_time ? String(row.end_time).slice(0, 5) : "", date: row.work_date, khoi: shift?.khoi, marks: shift?.marks }), overtimeMinutes };
  });
}

export async function GET(request: Request) {
  const gate = await requireAnyDuty(["nhan_su", "ke_toan", "ke_toan_truong", "tinh_luong", "chot_luong"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const period = new URL(request.url).searchParams.get("period") || todayInHoChiMinh().slice(0, 7);
  if (!PERIOD.test(period)) return jsonError("Chọn tháng lương.", 400);
  const from = `${period}-01`;
  const to = payrollDate(period, "9999-12-31");
  const seeSafety = canSeePayrollSafety(gate.access.role, gate.access.duties);
  const historyCols = "worker_id, effective_on, pay_kind, base_pay, standard_days, khoi, contract_type, probation_end, p1_base, p2_meal, p2_field_daily, p2_phone, p2_responsibility, p3_target, probation_salary, daily_rate, use_camp, bhxh_enabled, dependents, has_ck08, ot_policy, ot_base";
  const [workers, terms, stamps, adjustments, posted, safety, closed, setupRow, claims, holidays, rests, inputs, run, history, leaves] = await Promise.all([
    readPages((start, end) => gate.supabase.from("workers").select("id, full_name, role_title, phone, kind, profile_id").order("full_name").range(start, end)),
    readPages((start, end) => gate.supabase.from("pay_terms").select("worker_id, pay_kind, base_pay, standard_days, ot_weekday, ot_weekend, id_no, started_on, dossier_note, born_on, address, emergency_name, emergency_phone, khoi, contract_type, probation_end, p1_base, p2_meal, p2_field_daily, p2_phone, p2_responsibility, p3_target, probation_salary, daily_rate, use_camp, bhxh_enabled, dependents, has_ck08, ot_policy, ot_base").range(start, end)),
    readPages((start, end) => gate.supabase.from("attendance").select("worker_id, work_date, status, start_time, end_time, review_status, shift_kind, source, admin_edit").gte("work_date", from).lte("work_date", to).range(start, end)),
    readPages((start, end) => gate.supabase.from("pay_adjustments").select("worker_id, bonus, deduction, note").eq("period", period).range(start, end)),
    gate.supabase.from("pay_posts").select("journal_code, amount").eq("period", period).maybeSingle(),
    seeSafety
      ? readPages((start, end) => gate.supabase.from("worker_safety").select("id, worker_id, title, issued_on, expires_on, note, kind, paper_no, file_url").order("expires_on").range(start, end))
      : Promise.resolve({ data: [], error: null }),
    gate.supabase.from("attendance_closes").select("period").eq("period", period).maybeSingle(),
    gate.supabase.from("pay_setup").select("*").eq("id", "default").maybeSingle(),
    readPages((start, end) => gate.supabase.from("staff_claims").select("worker_id, work_date, kind, hours, status, time_from, time_to").gte("work_date", from).lte("work_date", to).range(start, end)),
    gate.supabase.from("pay_holidays").select("holiday_on").gte("holiday_on", from).lte("holiday_on", to),
    readPages((start, end) => gate.supabase.from("comp_rest").select("worker_id, sunday_date").gte("sunday_date", from).lte("sunday_date", to).range(start, end)),
    readPages((start, end) => gate.supabase.from("pay_month_inputs").select("worker_id, paid_leave_days, field_days, kpi_k, bonus, advance, deduction, note").eq("period", period).range(start, end)),
    gate.supabase.from("pay_runs").select("period, step, locked, unlock_note").eq("period", period).maybeSingle(),
    readPages((start, end) => gate.supabase.from("pay_term_history").select(historyCols).lte("effective_on", to).range(start, end)),
    readPages((start, end) => gate.supabase.from("leave_requests").select("id, worker_id, date_from, date_to, part, reason, note, status").eq("status", "nhan").lte("date_from", to).gte("date_to", from).range(start, end)),
  ]);
  const safetyRows = safety.error && /kind|paper_no|file_url|schema cache|column/i.test(safety.error.message)
    ? await gate.supabase.from("worker_safety").select("id, worker_id, title, issued_on, expires_on, note").order("expires_on")
    : safety;
  const termMid = terms.error && /khoi|contract_type|p1_base|schema cache|column/i.test(terms.error.message)
    ? await gate.supabase.from("pay_terms").select("worker_id, pay_kind, base_pay, standard_days, ot_weekday, ot_weekend, id_no, started_on, dossier_note, born_on, address, emergency_name, emergency_phone")
    : terms;
  const termRows = termMid.error && /born_on|address|emergency|schema cache|column/i.test(termMid.error.message)
    ? await gate.supabase.from("pay_terms").select("worker_id, pay_kind, base_pay, standard_days, ot_weekday, ot_weekend, id_no, started_on, dossier_note")
    : termMid;
  if (workers.error) return jsonError(workers.error.message, 400);
  if (termRows.error) return jsonError(missing(termRows.error.message) ? "Chưa chạy file SQL lương trên Supabase." : termRows.error.message, 400);
  const stampNoEdit = stamps.error && /admin_edit|schema cache|column/i.test(stamps.error.message)
    ? await gate.supabase.from("attendance").select("worker_id, work_date, status, start_time, end_time, review_status, shift_kind, source").gte("work_date", from).lte("work_date", to)
    : stamps;
  const stampRows = stampNoEdit.error && /review_status|shift_kind|source|schema cache|column/i.test(stampNoEdit.error.message)
    ? await gate.supabase.from("attendance").select("worker_id, work_date, status, start_time, end_time").gte("work_date", from).lte("work_date", to)
    : stampNoEdit;
  if (stampRows.error) return jsonError(stampRows.error.message, 400);
  if (adjustments.error) return jsonError(missing(adjustments.error.message) ? "Chưa chạy file SQL lương trên Supabase." : adjustments.error.message, 400);
  const papers = safetyRows.error ? [] : (safetyRows.data || []) as SafetyRow[];
  const termOf = new Map(((termRows.data || []) as Terms[]).map((row) => [row.worker_id, row]));
  const histOf = new Map<string, (Terms & { effective_on: string })[]>();
  for (const row of ((history.error ? [] : history.data || []) as (Terms & { effective_on: string })[])) {
    histOf.set(row.worker_id, [...(histOf.get(row.worker_id) || []), row]);
  }
  const extraOf = new Map(((adjustments.data || []) as Adjust[]).map((row) => [row.worker_id, row]));
  const byWorker = new Map<string, Stamp[]>();
  for (const row of (stampRows.data || []) as Stamp[]) {
    const list = byWorker.get(row.worker_id) || [];
    list.push(row);
    byWorker.set(row.worker_id, list);
  }
  const setup = setupRow.error || !setupRow.data ? defaultPaySetup() : setupFromRow(setupRow.data as Record<string, unknown>);
  const marks = marksFromSetup(setup);
  const monthClosed = Boolean(closed.data);
  const holidaySet = new Set(((holidays.error ? [] : holidays.data || []) as { holiday_on: string }[]).map((row) => String(row.holiday_on).slice(0, 10)));
  const restOf = new Map<string, Set<string>>();
  for (const row of ((rests.error ? [] : rests.data || []) as { worker_id: string; sunday_date: string }[])) {
    const set = restOf.get(row.worker_id) || new Set<string>();
    set.add(String(row.sunday_date).slice(0, 10));
    restOf.set(row.worker_id, set);
  }
  const claimOf = new Map<string, { work_date: string; kind: string; hours: number; status: string; time_from: string | null; time_to: string | null }[]>();
  for (const row of ((claims.error ? [] : claims.data || []) as { worker_id: string; work_date: string; kind: string; hours: number; status: string; time_from: string | null; time_to: string | null }[])) {
    claimOf.set(row.worker_id, [...(claimOf.get(row.worker_id) || []), row]);
  }
  const leaveOf = new Map<string, LeaveRow[]>();
  for (const row of ((leaves.error ? [] : leaves.data || []) as LeaveRow[])) {
    leaveOf.set(row.worker_id, [...(leaveOf.get(row.worker_id) || []), { ...row, date_from: String(row.date_from).slice(0, 10), date_to: String(row.date_to).slice(0, 10) }]);
  }
  const inputOf = new Map(((inputs.error ? [] : inputs.data || []) as { worker_id: string; paid_leave_days: number; field_days: number | null; kpi_k: number; bonus: number; advance: number; deduction: number; note: string | null }[]).map((row) => [row.worker_id, row]));
  const people = ((workers.data || []) as (Worker & { kind?: string | null; profile_id?: string | null })[]).map((worker) => {
    const current = termOf.get(worker.id);
    const histRows = histOf.get(worker.id) || [];
    const blended = histRows.length ? blendPayTerms(histRows, period, current || { worker_id: worker.id, effective_on: `${period}-01` }) : null;
    const file = mergePayTerms(current as Record<string, unknown> | undefined, blended as Record<string, unknown> | undefined) as typeof current;
    const extra = extraOf.get(worker.id);
    const monthIn = inputOf.get(worker.id);
    const pay = termsOf(file);
    const days = daysOf(byWorker.get(worker.id) || [], { khoi: file?.khoi || "", marks });
    const contract = (file?.contract_type === "OFFICIAL" || file?.contract_type === "PROBATION" || file?.contract_type === "SEASONAL" ? file.contract_type : "") as ContractType;
    const workDays = days.reduce((sum, row) => sum + creditUnits(row.status), 0);
    const restSundays = restOf.get(worker.id) || new Set<string>();
    const extraDays = extraDayUnits(days.map((row) => ({ date: row.date, status: row.status, sunday: weekdayOf(row.date) === 0 })), {
      holidays: holidaySet,
      restSundays,
      workDays,
      standard: setup.standardDays,
    });
    const extraWeekend = extraDays.extraWeekend;
    const extraHoliday = extraDays.extraHoliday;
    const approved = (claimOf.get(worker.id) || []).filter((row) => row.kind === "lam_them" && row.status === "nhan");
    const otWeekdayHrs = approved.filter((row) => weekdayOf(String(row.work_date).slice(0, 10)) !== 0 && !holidaySet.has(String(row.work_date).slice(0, 10))).reduce((sum, row) => sum + (Number(row.hours) || claimHours(String(row.time_from || ""), String(row.time_to || ""))), 0);
    const otWeekendHrs = approved.filter((row) => weekdayOf(String(row.work_date).slice(0, 10)) === 0 && !holidaySet.has(String(row.work_date).slice(0, 10))).reduce((sum, row) => sum + (Number(row.hours) || 0), 0);
    const otHolidayHrs = approved.filter((row) => holidaySet.has(String(row.work_date).slice(0, 10))).reduce((sum, row) => sum + (Number(row.hours) || 0), 0);
    const nightHrs = approved.reduce((sum, row) => sum + nightMinutes(String(row.time_from || "").slice(0, 5), String(row.time_to || "").slice(0, 5)) / 60, 0);
    const khoi = resolveKhoi({ khoi: file?.khoi, kind: worker.kind, profileId: worker.profile_id });
    const fieldDays = isFixedPay(khoi) ? 0 : monthIn?.field_days != null ? Number(monthIn.field_days) : khoi === "ky_thuat" && !file?.use_camp ? days.reduce((sum, row) => sum + creditUnits(row.status), 0) : 0;
    const leavePaid = leaveSplit(leaveOf.get(worker.id) || [], {
      from,
      to,
      khoi,
      holidays: holidaySet,
      saturdayHalf: marks.officeSaturdayHalf !== false,
      workedOf: (date) => days.filter((row) => row.date === date).reduce((sum, row) => sum + creditUnits(row.status), 0),
    }).paid;
    const paidLeave = isFixedPay(khoi) ? 0 : paidLeaveOf(monthIn ? monthIn.paid_leave_days : null, [...holidaySet].filter((day) => !days.some((row) => row.date === day && row.status !== "Vắng")).length + leavePaid);
    const profile: PayProfile = {
      contractType: contract,
      khoi,
      p1: Number(file?.p1_base) || 0,
      meal: Number(file?.p2_meal) || 0,
      fieldDaily: Number(file?.p2_field_daily) || 0,
      phone: Number(file?.p2_phone) || 0,
      responsibility: Number(file?.p2_responsibility) || 0,
      p3: Number(file?.p3_target) || 0,
      probationSalary: Number(file?.probation_salary) || 0,
      dailyRate: Number(file?.daily_rate) || 0,
      camp: Boolean(file?.use_camp),
      bhxh: Boolean(file?.bhxh_enabled),
      dependents: Number(file?.dependents) || 0,
      ck08: Boolean(file?.has_ck08),
      payKind: pay.payKind,
      basePay: pay.basePay,
      otPolicy: file?.ot_policy === "NORMAL" || file?.ot_policy === "CUSTOM" || file?.ot_policy === "STATUTORY" ? file.ot_policy : undefined,
      otBase: file?.ot_base === "P1_PLUS_P3" || file?.ot_base === "FULL_GROSS" || file?.ot_base === "CUSTOM_FIXED" || file?.ot_base === "P1_ONLY" ? file.ot_base : undefined,
    };
    const split = splitPayDays({ workDays, extraWeekend, extraHoliday, standardDays: setup.standardDays });
    const month: PayMonth = {
      workDays: split.workDays,
      paidLeaveDays: paidLeave,
      fieldDays,
      extraDaysNormal: split.extraDaysNormal,
      extraDaysWeekend: split.extraDaysWeekend,
      extraDaysHoliday: split.extraDaysHoliday,
      otWeekdayHrs,
      otWeekendHrs,
      otHolidayHrs,
      nightHrs,
      kpiK: monthIn?.kpi_k != null && Number.isFinite(Number(monthIn.kpi_k)) ? Number(monthIn.kpi_k) : 1,
      bonus: Number(monthIn?.bonus ?? extra?.bonus) || 0,
      advance: Number(monthIn?.advance) || 0,
      deduction: Number(monthIn?.deduction ?? extra?.deduction) || 0,
    };
    const staff = Boolean(contract);
    const slip3 = staff ? staffPay(profile, month, setup) : null;
    const slip = staff && slip3
      ? { dayUnits: slip3.dayUnits, absentUnits: 0, base: slip3.base, overtime: slip3.overtime, bonus: slip3.bonus, deduction: slip3.deduction, net: monthClosed ? slip3.net : 0, missing: slip3.missing }
      : payrollFor(pay, days, Number(extra?.bonus) || 0, Number(extra?.deduction) || 0);
    return {
      id: worker.id,
      name: worker.full_name,
      role: worker.role_title || "",
      phone: worker.phone || "",
      kind: worker.kind || "",
      profileId: worker.profile_id || "",
      ...pay,
      khoi,
      contractType: contract,
      probationEnd: file?.probation_end || "",
      p1: Number(file?.p1_base) || 0,
      meal: Number(file?.p2_meal) || 0,
      fieldDaily: Number(file?.p2_field_daily) || 0,
      phonePay: Number(file?.p2_phone) || 0,
      responsibility: Number(file?.p2_responsibility) || 0,
      p3: Number(file?.p3_target) || 0,
      probationSalary: Number(file?.probation_salary) || 0,
      dailyRate: Number(file?.daily_rate) || 0,
      camp: Boolean(file?.use_camp),
      bhxh: Boolean(file?.bhxh_enabled),
      dependents: Number(file?.dependents) || 0,
      ck08: Boolean(file?.has_ck08),
      otPolicy: file?.ot_policy || "",
      otBase: file?.ot_base || "",
      workDays,
      paidLeaveDays: paidLeave,
      fieldDays,
      kpiK: month.kpiK,
      advance: month.advance,
      mealPay: slip3?.meal || 0,
      fieldPay: slip3?.field || 0,
      phoneAllow: slip3?.phone || 0,
      p3Pay: slip3?.p3 || 0,
      bhxhWorker: slip3?.bhxhWorker || 0,
      tax: slip3?.tax || 0,
      gross: slip3?.gross || slip.base,
      idNo: file?.id_no || "",
      startedOn: file?.started_on || "",
      dossier: file?.dossier_note || "",
      bornOn: file?.born_on || "",
      address: file?.address || "",
      emergencyName: file?.emergency_name || "",
      emergencyPhone: file?.emergency_phone || "",
      safety: papers.filter((paper) => paper.worker_id === worker.id).map((paper) => ({
        id: paper.id,
        title: paper.title,
        kind: inferPaperKind(paper.kind, paper.title),
        paperNo: paper.paper_no || "",
        fileUrl: paper.file_url || "",
        issuedOn: paper.issued_on || "",
        expiresOn: paper.expires_on || "",
        note: paper.note || "",
      })),
      ...slip,
      note: extra?.note || "",
    };
  });
  const access = gate.access;
  const chief = access.role === "superadmin" || access.duties.includes("ke_toan_truong");
  const shown = seeSafety ? people : people.map((person) => ({ ...person, safety: [] }));
  const book = (posted.data || null) as { journal_code: string; amount: number } | null;
  return NextResponse.json({
    period,
    people: shown,
    total: shown.reduce((sum, row) => sum + row.net, 0),
    journal: book && book.journal_code !== "DANG-GHI" ? book.journal_code : "",
    watch: watchList(seeSafety ? people : shown, seeSafety ? papers : [], period, book && book.journal_code !== "DANG-GHI" ? book.journal_code : "", todayInHoChiMinh(), Boolean(terms.error) || Boolean(safetyRows.error), seeSafety),
    canEdit: access.role === "superadmin" || access.duties.includes("nhan_su") || chief,
    canEditSafety: canEditPersonPapers(access.role, access.duties),
    canSeeSafety: seeSafety,
    canPost: access.role === "superadmin" || access.duties.includes("ke_toan") || chief,
    closed: monthClosed,
    run: run.error ? { step: 1, locked: false } : (run.data || { step: 1, locked: false }),
    canRun: canRunPayroll(access.role, access.duties),
    canLock: canLockPayroll(access.role, access.duties),
    canUnlock: access.role === "superadmin",
    setup: { field1: setup.field1, field2: setup.field2, field3: setup.field3, probationDays: setup.probationDays, standardDays: setup.standardDays, mealCap: setup.mealCap, bhxhFloor: setup.bhxhFloor, hoursPerDay: setup.hoursPerDay, bhxhWorker: setup.bhxhWorker, bhxhCompany: setup.bhxhCompany, selfDeduct: setup.selfDeduct, dependentDeduct: setup.dependentDeduct, fieldOnExtra: setup.fieldOnExtra },
    sql: setupRow.error && /pay_setup|schema cache|does not exist/i.test(setupRow.error.message) ? "Chưa chạy file SQL nhân sự lương trên Supabase. Dán file 20261227121000_run_hr_payroll.sql rồi tải lại." : "",
  });
}

export async function POST(request: Request) {
  const gate = await requireAnyDuty(["nhan_su", "ke_toan", "ke_toan_truong", "tinh_luong", "chot_luong"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const access = gate.access;
  const chief = access.role === "superadmin" || access.duties.includes("ke_toan_truong");
  const canEdit = access.role === "superadmin" || access.duties.includes("nhan_su") || chief;
  try {
    if (body?.kind === "month_input") {
      if (!canRunPayroll(access.role, access.duties) && !canEdit) return jsonError("Bạn không có quyền tính lương.", 403);
      const period = String(body.period || "");
      const workerId = String(body.worker_id || "");
      if (!PERIOD.test(period) || !workerId) return jsonError("Chọn người và tháng.", 400);
      const locked = await gate.supabase.from("pay_runs").select("locked").eq("period", period).maybeSingle();
      if ((locked.data as { locked?: boolean } | null)?.locked) return jsonError("Kỳ lương đã chốt.", 400);
      const paidLeave = Number(body.paid_leave_days);
      const fieldDays = body.field_days === "" || body.field_days == null ? null : Number(body.field_days);
      const kpi = body.kpi_k === "" || body.kpi_k == null ? 1 : Number(body.kpi_k);
      const bonus = Math.round(Number(body.bonus) || 0);
      const advance = Math.round(Number(body.advance) || 0);
      const deduction = Math.round(Number(body.deduction) || 0);
      if (![paidLeave, kpi, bonus, advance, deduction].every((value) => Number.isFinite(value) && value >= 0) || (fieldDays != null && (!Number.isFinite(fieldDays) || fieldDays < 0))) {
        return jsonError("Số ngày, hệ số hoặc tiền không được âm.", 400);
      }
      const saved = await gate.supabase.from("pay_month_inputs").upsert({
        worker_id: workerId,
        period,
        paid_leave_days: paidLeave,
        field_days: fieldDays,
        kpi_k: kpi,
        bonus,
        advance,
        deduction,
        note: String(body.note || "").trim() || null,
      });
      if (saved.error) return jsonError(/pay_month_inputs|schema cache|does not exist/i.test(saved.error.message) ? "Chưa chạy file SQL nhân sự lương trên Supabase. Dán file 20261227121000_run_hr_payroll.sql rồi tải lại." : saved.error.message, 400);
      return NextResponse.json({ ok: true, message: "Đã lưu tháng." });
    }
    if (body?.kind === "calc") {
      if (!canRunPayroll(access.role, access.duties)) return jsonError("Bạn không có quyền tính lương.", 403);
      const period = String(body.period || "");
      if (!PERIOD.test(period)) return jsonError("Chọn tháng lương.", 400);
      const closed = await gate.supabase.from("attendance_closes").select("period").eq("period", period).maybeSingle();
      if (!closed.data) return jsonError("Chốt chấm công trước khi tính lương.", 400);
      const locked = await gate.supabase.from("pay_runs").select("locked").eq("period", period).maybeSingle();
      if ((locked.data as { locked?: boolean } | null)?.locked) return jsonError("Kỳ lương đã chốt.", 400);
      const saved = await gate.supabase.from("pay_runs").upsert({ period, step: 4, locked: false });
      if (saved.error) return jsonError(/pay_runs|schema cache|does not exist/i.test(saved.error.message) ? "Chưa chạy file SQL nhân sự lương trên Supabase." : saved.error.message, 400);
      return NextResponse.json({ ok: true, step: 4 });
    }
    if (body?.kind === "lock") {
      if (!canLockPayroll(access.role, access.duties)) return jsonError("Bạn không có quyền chốt lương.", 403);
      const period = String(body.period || "");
      if (!PERIOD.test(period)) return jsonError("Chọn tháng lương.", 400);
      const closed = await gate.supabase.from("attendance_closes").select("period").eq("period", period).maybeSingle();
      if (!closed.data) return jsonError("Chốt chấm công trước khi khóa lương.", 400);
      const run = await gate.supabase.from("pay_runs").select("step, locked").eq("period", period).maybeSingle();
      if ((run.data as { locked?: boolean } | null)?.locked) return jsonError("Kỳ lương đã chốt.", 400);
      if (Number((run.data as { step?: number } | null)?.step || 0) < 4) return jsonError("Tính lương trước khi chốt.", 400);
      const saved = await gate.supabase.from("pay_runs").upsert({ period, step: 6, locked: true, locked_by: gate.user.id, locked_at: new Date().toISOString() });
      if (saved.error) return jsonError(saved.error.message, 400);
      return NextResponse.json({ ok: true });
    }
    if (body?.kind === "unlock") {
      if (access.role !== "superadmin") return jsonError("Chỉ superadmin mới mở khóa kỳ lương.", 403);
      const period = String(body.period || "");
      const note = String(body.note || "").trim();
      if (!PERIOD.test(period) || !note) return jsonError("Ghi lý do mở khóa.", 400);
      const saved = await gate.supabase.from("pay_runs").upsert({ period, step: 4, locked: false, unlock_note: note });
      if (saved.error) return jsonError(saved.error.message, 400);
      return NextResponse.json({ ok: true });
    }
    if (body?.kind === "terms") {
      if (!canEdit) return jsonError("Nhân sự hoặc kế toán trưởng mới sửa hồ sơ lương.", 403);
      const workerId = String(body.worker_id || "");
      if (!workerId) return jsonError("Chọn người.", 400);
      const effectivePeriod = String(body.effective_on || todayInHoChiMinh()).slice(0, 7);
      if (PERIOD.test(effectivePeriod)) {
        const locked = await gate.supabase.from("pay_runs").select("locked").eq("period", effectivePeriod).maybeSingle();
        if ((locked.data as { locked?: boolean } | null)?.locked) return jsonError("Kỳ lương đã chốt.", 400);
      }
      const payKind = body.pay_kind === "ngay" ? "ngay" : "thang";
      const base = Math.round(Number(body.base_pay) || 0);
      const days = Number(body.standard_days) || 26;
      const weekday = Number.isFinite(Number(body.ot_weekday)) ? Number(body.ot_weekday) : 1.5;
      const weekend = Number.isFinite(Number(body.ot_weekend)) ? Number(body.ot_weekend) : 2;
      if (base < 0 || days < 1 || days > 31 || weekday < 0 || weekday > 5 || weekend < 0 || weekend > 5) {
        return jsonError("Lương, ngày công chuẩn hoặc hệ số tăng ca chưa hợp lệ.", 400);
      }
      const khoi = body.khoi === "quan_tri" || body.khoi === "ky_thuat" || body.khoi === "van_phong" || body.khoi === "cong_nhan" ? body.khoi : isKhoi(String(body.khoi || "")) ? String(body.khoi) : null;
      const contract = body.contract_type === "OFFICIAL" || body.contract_type === "PROBATION" || body.contract_type === "SEASONAL" ? body.contract_type : null;
      const row = {
        worker_id: workerId,
        pay_kind: payKind,
        base_pay: base,
        standard_days: days,
        ot_weekday: weekday,
        ot_weekend: weekend,
        id_no: String(body.id_no || "").trim() || null,
        started_on: String(body.started_on || "").slice(0, 10) || null,
        dossier_note: String(body.dossier_note || "").trim() || null,
        born_on: String(body.born_on || "").slice(0, 10) || null,
        address: String(body.address || "").trim() || null,
        emergency_name: String(body.emergency_name || "").trim() || null,
        emergency_phone: String(body.emergency_phone || "").trim() || null,
        khoi,
        contract_type: contract,
        probation_end: String(body.probation_end || "").slice(0, 10) || (contract === "PROBATION" ? probationEndOn(String(body.started_on || "").slice(0, 10), (await loadPaySetup(gate.supabase)).probationDays) || null : null),
        p1_base: Math.round(Number(body.p1) || 0),
        p2_meal: Math.round(Number(body.meal) || 0),
        p2_field_daily: Math.round(Number(body.field_daily) || 0),
        p2_phone: Math.round(Number(body.phone_pay) || 0),
        p2_responsibility: Math.round(Number(body.responsibility) || 0),
        p3_target: Math.round(Number(body.p3) || 0),
        probation_salary: Math.round(Number(body.probation_salary) || 0),
        daily_rate: Math.round(Number(body.daily_rate) || 0),
        use_camp: body.camp === true || body.camp === "true" || body.camp === "on",
        bhxh_enabled: body.bhxh === true || body.bhxh === "true" || body.bhxh === "on",
        dependents: Math.max(0, Math.round(Number(body.dependents) || 0)),
        has_ck08: body.ck08 === true || body.ck08 === "true" || body.ck08 === "on",
        ot_policy: body.ot_policy === "NORMAL" || body.ot_policy === "CUSTOM" || body.ot_policy === "STATUTORY" ? body.ot_policy : null,
        ot_base: body.ot_base === "P1_PLUS_P3" || body.ot_base === "FULL_GROSS" || body.ot_base === "CUSTOM_FIXED" || body.ot_base === "P1_ONLY" ? body.ot_base : null,
      };
      let saved = await gate.supabase.from("pay_terms").upsert(row).select("worker_id").single();
      if (saved.error && /khoi|contract_type|p1_base|schema cache|column/i.test(saved.error.message)) {
        return jsonError("Chưa chạy file SQL nhân sự lương trên Supabase. Dán file 20261227121000_run_hr_payroll.sql rồi tải lại.", 400);
      }
      if (saved.error && /born_on|address|emergency|schema cache|column/i.test(saved.error.message)) {
        const plain = Object.fromEntries(Object.entries(row).filter(([key]) => key !== "born_on" && key !== "address" && key !== "emergency_name" && key !== "emergency_phone"));
        saved = await gate.supabase.from("pay_terms").upsert(plain as typeof row).select("worker_id").single();
        if (!saved.error) return NextResponse.json({ ...saved.data, message: "Đã lưu mức lương. Chạy file SQL hồ sơ nhân sự để lưu ngày sinh và người liên hệ." });
      }
      if (saved.error) return jsonError(missing(saved.error.message) ? "Chưa chạy file SQL lương trên Supabase." : saved.error.message, 400);
      const effective = String(body.effective_on || "").slice(0, 10) || todayInHoChiMinh();
      await gate.supabase.from("pay_term_history").upsert({
        worker_id: workerId,
        effective_on: effective,
        pay_kind: row.pay_kind,
        base_pay: row.base_pay,
        standard_days: row.standard_days,
        khoi: row.khoi,
        contract_type: row.contract_type,
        probation_end: row.probation_end,
        p1_base: row.p1_base,
        p2_meal: row.p2_meal,
        p2_field_daily: row.p2_field_daily,
        p2_phone: row.p2_phone,
        p2_responsibility: row.p2_responsibility,
        p3_target: row.p3_target,
        probation_salary: row.probation_salary,
        daily_rate: row.daily_rate,
        use_camp: row.use_camp,
        bhxh_enabled: row.bhxh_enabled,
        dependents: row.dependents,
        has_ck08: row.has_ck08,
        ot_policy: row.ot_policy,
        ot_base: row.ot_base,
      });
      return NextResponse.json({ ...saved.data, message: "Đã lưu hồ sơ." });
    }
    if (body?.kind === "confirm_official") {
      if (!canEdit) return jsonError("Nhân sự mới xác nhận chuyển chính thức.", 403);
      const workerId = String(body.worker_id || "");
      if (!workerId) return jsonError("Chọn người.", 400);
      const saved = await gate.supabase.from("pay_terms").update({ contract_type: "OFFICIAL" }).eq("worker_id", workerId);
      if (saved.error) return jsonError(saved.error.message, 400);
      const current = await gate.supabase.from("pay_terms").select("*").eq("worker_id", workerId).maybeSingle();
      const row = (current.data || {}) as Terms;
      await gate.supabase.from("pay_term_history").upsert({
        worker_id: workerId,
        effective_on: todayInHoChiMinh(),
        pay_kind: row.pay_kind || "thang",
        base_pay: Number(row.base_pay) || 0,
        standard_days: Number(row.standard_days) || 26,
        khoi: row.khoi || null,
        contract_type: "OFFICIAL",
        probation_end: row.probation_end || null,
        p1_base: Number(row.p1_base) || 0,
        p2_meal: Number(row.p2_meal) || 0,
        p2_field_daily: Number(row.p2_field_daily) || 0,
        p2_phone: Number(row.p2_phone) || 0,
        p2_responsibility: Number(row.p2_responsibility) || 0,
        p3_target: Number(row.p3_target) || 0,
        probation_salary: Number(row.probation_salary) || 0,
        daily_rate: Number(row.daily_rate) || 0,
        use_camp: Boolean(row.use_camp),
        bhxh_enabled: Boolean(row.bhxh_enabled),
        dependents: Number(row.dependents) || 0,
        has_ck08: Boolean(row.has_ck08),
        ot_policy: row.ot_policy || null,
        ot_base: row.ot_base || null,
      });
      return NextResponse.json({ ok: true, message: "Đã chuyển chính thức." });
    }
    if (body?.kind === "safety" || body?.kind === "safety_remove" || body?.kind === "safety_file") {
      if (!canEditPersonPapers(access.role, access.duties)) return jsonError("Nhân sự hoặc admin hiện trường mới sửa giấy an toàn.", 403);
      if (body.kind === "safety_file") {
        const fileUrl = String(body.file_url || "").trim();
        if (!body.id || !fileUrl) return jsonError("Chọn giấy và tệp.", 400);
        const saved = await gate.supabase.from("worker_safety").update({ file_url: fileUrl }).eq("id", String(body.id));
        if (saved.error) return jsonError(/file_url|schema cache|column/i.test(saved.error.message) ? "Chưa chạy file SQL hồ sơ vào cổng." : saved.error.message, 400);
        return NextResponse.json({ id: body.id });
      }
      if (body.kind === "safety_remove") {
        const removed = await gate.supabase.from("worker_safety").delete().eq("id", String(body.id || ""));
        if (removed.error) return jsonError(/schema cache|does not exist/i.test(removed.error.message) ? "Chưa chạy file SQL hồ sơ nhân sự." : removed.error.message, 400);
        return NextResponse.json({ id: body.id });
      }
      const paperKind = String(body.paper_kind || body.safety_kind || "").trim();
      const title = String(body.title || "").trim() || (isPersonPaperKind(paperKind) ? paperKindLabel(paperKind) : "");
      const workerId = String(body.worker_id || "");
      if (!workerId || !title) return jsonError("Chọn loại giấy hoặc nhập tên giấy.", 400);
      const row = {
        worker_id: workerId,
        title,
        kind: isPersonPaperKind(paperKind) ? paperKind : null,
        paper_no: String(body.paper_no || "").trim() || null,
        file_url: String(body.file_url || "").trim() || null,
        issued_on: String(body.issued_on || "").slice(0, 10) || null,
        expires_on: String(body.expires_on || "").slice(0, 10) || null,
        note: String(body.note || "").trim() || null,
      };
      const listed = await gate.supabase.from("worker_safety").select("id, kind, title, issued_on, expires_on, file_url").eq("worker_id", workerId);
      const owned = (listed.data || []) as { id: string; kind?: string | null; title?: string | null; issued_on?: string | null; expires_on?: string | null; file_url?: string | null }[];
      const matchKind = inferPaperKind(row.kind, title);
      const current = listed.error ? null : matchKind ? pickPaperForKind(owned, matchKind) : owned.find((paper) => paper.title === title) || null;
      const kept = current ? { ...row, file_url: keepPaperFile(row.file_url, current.file_url) } : row;
      let inserted = current
        ? await gate.supabase.from("worker_safety").update(kept).eq("id", current.id).select("id").single()
        : await gate.supabase.from("worker_safety").insert(row).select("id").single();
      if (inserted.error && /kind|paper_no|file_url|schema cache|column/i.test(inserted.error.message)) {
        inserted = current
          ? await gate.supabase.from("worker_safety").update({
            title,
            issued_on: row.issued_on,
            expires_on: row.expires_on,
            note: row.note,
          }).eq("id", current.id).select("id").single()
          : await gate.supabase.from("worker_safety").insert({
            worker_id: workerId,
            title,
            issued_on: row.issued_on,
            expires_on: row.expires_on,
            note: row.note,
          }).select("id").single();
        if (!inserted.error) return NextResponse.json({ ...inserted.data, message: "Đã lưu giấy. Chạy file SQL hồ sơ vào cổng để lưu loại giấy và ảnh." });
      }
      if (inserted.error) return jsonError(/schema cache|does not exist/i.test(inserted.error.message) ? "Chưa chạy file SQL hồ sơ nhân sự." : inserted.error.message, 400);
      return NextResponse.json({ ...inserted.data, message: "Đã lưu giấy." });
    }
    if (body?.kind === "adjust") {
      if (!canEdit) return jsonError("Nhân sự hoặc kế toán trưởng mới sửa thưởng.", 403);
      const workerId = String(body.worker_id || "");
      const period = String(body.period || "");
      const bonus = Math.round(Number(body.bonus) || 0);
      const deduction = Math.round(Number(body.deduction) || 0);
      if (!workerId || !PERIOD.test(period) || bonus < 0 || deduction < 0) return jsonError("Thưởng và khấu trừ phải là số không âm.", 400);
      const locked = await gate.supabase.from("pay_runs").select("locked").eq("period", period).maybeSingle();
      if ((locked.data as { locked?: boolean } | null)?.locked) return jsonError("Kỳ lương đã chốt.", 400);
      const saved = await gate.supabase.from("pay_adjustments").upsert({
        worker_id: workerId,
        period,
        bonus,
        deduction,
        note: String(body.note || "").trim() || null,
      }, { onConflict: "worker_id,period" }).select("id").single();
      if (saved.error) return jsonError(missing(saved.error.message) ? "Chưa chạy file SQL lương trên Supabase." : saved.error.message, 400);
      return NextResponse.json(saved.data);
    }
    if (body?.kind !== "post") return jsonError("Không rõ việc cần lưu.", 400);
    if (!(access.role === "superadmin" || access.duties.includes("ke_toan") || chief)) return jsonError("Kế toán mới ghi lương vào sổ cái.", 403);
    const period = String(body.period || "");
    if (!PERIOD.test(period)) return jsonError("Chọn tháng lương.", 400);
    const closed = await gate.supabase.from("attendance_closes").select("period").eq("period", period).maybeSingle();
    if (!closed.data) return jsonError("Chốt chấm công trước khi ghi lương.", 400);
    const run = await gate.supabase.from("pay_runs").select("locked").eq("period", period).maybeSingle();
    if (!(run.data as { locked?: boolean } | null)?.locked) return jsonError("Khóa lương trước khi ghi sổ.", 400);
    const loaded = await GET(new Request(`http://local/api/payroll?period=${period}`, { headers: request.headers }));
    const sheet = await loaded.json() as { people?: { name: string; net: number }[]; journal?: string; message?: string };
    if (!loaded.ok) return jsonError(sheet.message || "Không tính được lương.", 400);
    if (sheet.journal) return jsonError(`Tháng này đã ghi sổ ${sheet.journal}.`, 400);
    const lines = payrollJournal(sheet.people || []);
    if (!lines.length) return jsonError("Tháng này chưa có số lương để ghi.", 400);
    assertJournal(lines);
    const source = `LUONG-${period}`;
    const prior = await gate.supabase.from("gl_journals").select("code").eq("source_no", source).maybeSingle();
    if (prior.data && (prior.data as { code: string }).code) {
      await gate.supabase.from("pay_posts").upsert({ period, journal_code: (prior.data as { code: string }).code, amount: lines.reduce((sum, line) => sum + line.debit, 0) });
      return jsonError(`Tháng này đã có chứng từ ${(prior.data as { code: string }).code}.`, 400);
    }
    const existing = await gate.supabase.from("pay_posts").select("journal_code").eq("period", period).maybeSingle();
    const stamped = (existing.data as { journal_code: string } | null)?.journal_code || "";
    if (stamped && stamped !== "DANG-GHI") return jsonError(`Tháng này đã ghi sổ ${stamped}.`, 400);
    if (!existing.data) {
      const lock = await gate.supabase.from("pay_posts").insert({ period, journal_code: "DANG-GHI", amount: 0 });
      if (lock.error) return jsonError(missing(lock.error.message) ? "Chưa chạy file SQL lương trên Supabase." : "Tháng này đang được ghi.", 400);
    }
    const amount = lines.reduce((sum, line) => sum + line.debit, 0);
    const posted = await gate.supabase.rpc("post_gl_journal", {
      p_body: {
        date: payrollDate(period, todayInHoChiMinh()),
        description: `Lương ${period}`,
        source_no: source,
        image_url: "",
        lines,
      } as Json,
    });
    if (posted.error) {
      await gate.supabase.from("pay_posts").delete().eq("period", period).eq("journal_code", "DANG-GHI");
      return jsonError(posted.error.message, 400);
    }
    const code = String((posted.data as { code?: string } | null)?.code || "");
    await gate.supabase.from("pay_posts").update({ journal_code: code, amount }).eq("period", period);
    return NextResponse.json({ code, amount });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được lương.", 400);
  }
}
