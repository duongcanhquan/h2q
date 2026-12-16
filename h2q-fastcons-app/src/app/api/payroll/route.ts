import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { requireAnyDuty } from "@/lib/data/people";
import { assertJournal } from "@/lib/construction/ledger";
import { payrollDate, payrollFor, payrollJournal, type PayTerms, type WorkDay } from "@/lib/construction/payroll";
import { todayInHoChiMinh, workShift } from "@/lib/construction/rules";
import type { Json } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

const PERIOD = /^\d{4}-\d{2}$/;

type Worker = { id: string; full_name: string; role_title: string | null; phone: string | null };
type Terms = { worker_id: string; pay_kind: string; base_pay: number; standard_days: number; ot_weekday: number; ot_weekend: number; id_no: string | null; started_on: string | null; dossier_note: string | null };
type Adjust = { worker_id: string; bonus: number; deduction: number; note: string | null };
type Stamp = { work_date: string; worker_id: string; status: string; start_time: string | null; end_time: string | null };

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

function daysOf(rows: Stamp[]): WorkDay[] {
  return rows.map((row) => {
    let overtimeMinutes = 0;
    if (row.status !== "Vắng" && row.start_time && row.end_time) {
      try {
        overtimeMinutes = workShift(row.start_time, row.end_time).overtimeMinutes;
      } catch {
        overtimeMinutes = 0;
      }
    }
    return { date: row.work_date, status: row.status, overtimeMinutes };
  });
}

export async function GET(request: Request) {
  const gate = await requireAnyDuty(["nhan_su", "ke_toan", "ke_toan_truong"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const period = new URL(request.url).searchParams.get("period") || todayInHoChiMinh().slice(0, 7);
  if (!PERIOD.test(period)) return jsonError("Chọn tháng lương.", 400);
  const from = `${period}-01`;
  const to = payrollDate(period, "9999-12-31");
  const [workers, terms, stamps, adjustments, posted] = await Promise.all([
    gate.supabase.from("workers").select("id, full_name, role_title, phone").order("full_name"),
    gate.supabase.from("pay_terms").select("worker_id, pay_kind, base_pay, standard_days, ot_weekday, ot_weekend, id_no, started_on, dossier_note"),
    gate.supabase.from("attendance").select("worker_id, work_date, status, start_time, end_time").gte("work_date", from).lte("work_date", to),
    gate.supabase.from("pay_adjustments").select("worker_id, bonus, deduction, note").eq("period", period),
    gate.supabase.from("pay_posts").select("journal_code, amount").eq("period", period).maybeSingle(),
  ]);
  if (workers.error) return jsonError(workers.error.message, 400);
  if (terms.error) return jsonError(missing(terms.error.message) ? "Chưa chạy file SQL lương trên Supabase." : terms.error.message, 400);
  if (stamps.error) return jsonError(stamps.error.message, 400);
  if (adjustments.error) return jsonError(missing(adjustments.error.message) ? "Chưa chạy file SQL lương trên Supabase." : adjustments.error.message, 400);
  const termOf = new Map(((terms.data || []) as Terms[]).map((row) => [row.worker_id, row]));
  const extraOf = new Map(((adjustments.data || []) as Adjust[]).map((row) => [row.worker_id, row]));
  const byWorker = new Map<string, Stamp[]>();
  for (const row of (stamps.data || []) as Stamp[]) {
    const list = byWorker.get(row.worker_id) || [];
    list.push(row);
    byWorker.set(row.worker_id, list);
  }
  const people = ((workers.data || []) as Worker[]).map((worker) => {
    const file = termOf.get(worker.id);
    const extra = extraOf.get(worker.id);
    const pay = termsOf(file);
    const slip = payrollFor(pay, daysOf(byWorker.get(worker.id) || []), Number(extra?.bonus) || 0, Number(extra?.deduction) || 0);
    return {
      id: worker.id,
      name: worker.full_name,
      role: worker.role_title || "",
      phone: worker.phone || "",
      ...pay,
      idNo: file?.id_no || "",
      startedOn: file?.started_on || "",
      dossier: file?.dossier_note || "",
      ...slip,
      note: extra?.note || "",
    };
  });
  const access = gate.access;
  const chief = access.role === "admin" || access.duties.includes("ke_toan_truong");
  const book = (posted.data || null) as { journal_code: string; amount: number } | null;
  return NextResponse.json({
    period,
    people,
    total: people.reduce((sum, row) => sum + row.net, 0),
    journal: book && book.journal_code !== "DANG-GHI" ? book.journal_code : "",
    canEdit: access.role === "admin" || access.duties.includes("nhan_su") || chief,
    canPost: access.role === "admin" || access.duties.includes("ke_toan") || chief,
  });
}

export async function POST(request: Request) {
  const gate = await requireAnyDuty(["nhan_su", "ke_toan", "ke_toan_truong"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const access = gate.access;
  const chief = access.role === "admin" || access.duties.includes("ke_toan_truong");
  const canEdit = access.role === "admin" || access.duties.includes("nhan_su") || chief;
  try {
    if (body?.kind === "terms") {
      if (!canEdit) return jsonError("Nhân sự hoặc kế toán trưởng mới sửa hồ sơ lương.", 403);
      const workerId = String(body.worker_id || "");
      if (!workerId) return jsonError("Chọn người.", 400);
      const payKind = body.pay_kind === "ngay" ? "ngay" : "thang";
      const base = Math.round(Number(body.base_pay) || 0);
      const days = Number(body.standard_days) || 26;
      const weekday = Number(body.ot_weekday);
      const weekend = Number(body.ot_weekend);
      if (base < 0 || days < 1 || days > 31 || weekday < 0 || weekday > 5 || weekend < 0 || weekend > 5) {
        return jsonError("Lương, ngày công chuẩn hoặc hệ số tăng ca chưa hợp lệ.", 400);
      }
      const saved = await gate.supabase.from("pay_terms").upsert({
        worker_id: workerId,
        pay_kind: payKind,
        base_pay: base,
        standard_days: days,
        ot_weekday: weekday,
        ot_weekend: weekend,
        id_no: String(body.id_no || "").trim() || null,
        started_on: String(body.started_on || "").slice(0, 10) || null,
        dossier_note: String(body.dossier_note || "").trim() || null,
      }).select("worker_id").single();
      if (saved.error) return jsonError(missing(saved.error.message) ? "Chưa chạy file SQL lương trên Supabase." : saved.error.message, 400);
      return NextResponse.json(saved.data);
    }
    if (body?.kind === "adjust") {
      if (!canEdit) return jsonError("Nhân sự hoặc kế toán trưởng mới sửa thưởng.", 403);
      const workerId = String(body.worker_id || "");
      const period = String(body.period || "");
      const bonus = Math.round(Number(body.bonus) || 0);
      const deduction = Math.round(Number(body.deduction) || 0);
      if (!workerId || !PERIOD.test(period) || bonus < 0 || deduction < 0) return jsonError("Thưởng và khấu trừ phải là số không âm.", 400);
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
    if (!(access.role === "admin" || access.duties.includes("ke_toan") || chief)) return jsonError("Kế toán mới ghi lương vào sổ cái.", 403);
    const period = String(body.period || "");
    if (!PERIOD.test(period)) return jsonError("Chọn tháng lương.", 400);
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
