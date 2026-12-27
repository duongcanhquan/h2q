import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { requireUser } from "@/lib/data/field";
import { loadAccess } from "@/lib/data/people";
import { canEditPaySetup } from "@/lib/construction/duties";
import { cleanPaySetup, defaultPaySetup, setupFromRow, setupPayload, type PaySetup } from "@/lib/construction/pay-setup";
import { clearPaySetupMemo } from "@/lib/data/pay";

export const runtime = "nodejs";

function missing(message: string) {
  return /pay_setup|pay_holidays|schema cache|does not exist/i.test(message);
}

export async function GET() {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const [access, setupRow, holidays] = await Promise.all([
    loadAccess(gate.supabase, gate.user.id),
    gate.supabase.from("pay_setup").select("*").eq("id", "default").maybeSingle(),
    gate.supabase.from("pay_holidays").select("holiday_on, title").order("holiday_on"),
  ]);
  if (setupRow.error && missing(setupRow.error.message)) {
    return NextResponse.json({ setup: defaultPaySetup(), holidays: [], canEdit: canEditPaySetup(access.role, access.duties), sql: "Chưa chạy file SQL nhân sự lương trên Supabase. Dán file 20261227121000_run_hr_payroll.sql rồi tải lại." });
  }
  if (setupRow.error) return jsonError(setupRow.error.message, 400);
  const setup = setupRow.data ? setupFromRow(setupRow.data as Record<string, unknown>) : defaultPaySetup();
  return NextResponse.json({
    setup,
    holidays: holidays.error ? [] : holidays.data || [],
    canEdit: canEditPaySetup(access.role, access.duties),
  });
}

export async function POST(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const access = await loadAccess(gate.supabase, gate.user.id);
  if (!canEditPaySetup(access.role, access.duties)) return jsonError("Bạn không có quyền cài đặt lương.", 403);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (body?.kind === "holiday") {
    const day = String(body.holiday_on || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return jsonError("Chọn ngày lễ.", 400);
    const saved = await gate.supabase.from("pay_holidays").upsert({ holiday_on: day, title: String(body.title || "Ngày lễ") });
    if (saved.error) return jsonError(missing(saved.error.message) ? "Chưa chạy file SQL nhân sự lương trên Supabase." : saved.error.message, 400);
    return NextResponse.json({ ok: true });
  }
  if (body?.kind === "holiday_remove") {
    const removed = await gate.supabase.from("pay_holidays").delete().eq("holiday_on", String(body.holiday_on || "").slice(0, 10));
    if (removed.error) return jsonError(removed.error.message, 400);
    return NextResponse.json({ ok: true });
  }
  const setup = cleanPaySetup(body as Partial<PaySetup>);
  const saved = await gate.supabase.from("pay_setup").upsert({
    id: "default",
    standard_days: setup.standardDays,
    hours_per_day: setup.hoursPerDay,
    morning_end: setup.morningEnd,
    full_leave: setup.fullLeave,
    late_absent: setup.lateAbsent,
    min_stay: setup.minStay,
    ot_policy: setup.otPolicy,
    ot_base: setup.otBase,
    meal_cap: setup.mealCap,
    field_on_extra: setup.fieldOnExtra,
    bhxh_worker: setup.bhxhWorker,
    bhxh_company: setup.bhxhCompany,
    bhxh_floor: setup.bhxhFloor,
    self_deduct: setup.selfDeduct,
    dependent_deduct: setup.dependentDeduct,
    probation_days: setup.probationDays,
    office_saturday_half: setup.officeSaturdayHalf,
    payload: setupPayload(setup),
    updated_at: new Date().toISOString(),
  });
  if (saved.error) return jsonError(missing(saved.error.message) ? "Chưa chạy file SQL nhân sự lương trên Supabase. Dán file 20261227121000_run_hr_payroll.sql rồi tải lại." : saved.error.message, 400);
  clearPaySetupMemo();
  return NextResponse.json({ ok: true, setup });
}
