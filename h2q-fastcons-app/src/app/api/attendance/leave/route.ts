import { NextResponse } from "next/server";
import { jsonError, readPages, requireUser, type Db } from "@/lib/data/field";
import { loadAccess } from "@/lib/data/people";
import { canReviewAttendance } from "@/lib/construction/duties";
import { addDays, checkLeaveInput, leaveMonths, leaveOverlaps, leaveTotal, type LeaveRow } from "@/lib/construction/leave";
import { weekdayOf } from "@/lib/construction/staff-clock";
import { loadShiftMarks } from "@/lib/data/pay";
import { todayInHoChiMinh } from "@/lib/construction/rules";

export const runtime = "nodejs";

const LEAVE_SQL = "Chưa chạy file SQL đơn nghỉ trên Supabase. Dán file 20261228101000_run_leave_requests.sql rồi tải lại.";
const COLS = "id, worker_id, date_from, date_to, part, reason, note, sunday_date, status, review_note, created_at";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function failure(message: string) {
  return jsonError(/leave_requests|schema cache|does not exist/i.test(message) ? LEAVE_SQL : message.replace(/^.*ERROR:\s*/i, ""), 400);
}

function shaped(row: Record<string, unknown>): LeaveRow {
  return {
    id: String(row.id),
    worker_id: String(row.worker_id),
    date_from: String(row.date_from).slice(0, 10),
    date_to: String(row.date_to).slice(0, 10),
    part: String(row.part || "ca_ngay"),
    reason: String(row.reason || ""),
    note: String(row.note || ""),
    status: String(row.status || "cho"),
    sunday_date: row.sunday_date ? String(row.sunday_date).slice(0, 10) : null,
    review_note: row.review_note ? String(row.review_note) : null,
  };
}

async function workerOf(supabase: Db, userId: string) {
  const found = await supabase.from("workers").select("id").eq("profile_id", userId).limit(1);
  if (found.error) throw new Error(found.error.message);
  return ((found.data || []) as { id: string }[])[0] || null;
}

async function closedMonth(supabase: Db, row: Pick<LeaveRow, "date_from" | "date_to">) {
  const closed = await supabase.from("attendance_closes").select("period").in("period", leaveMonths(row));
  if (closed.error) return false;
  return (closed.data || []).length > 0;
}

async function clashes(supabase: Db, workerId: string, row: Pick<LeaveRow, "date_from" | "date_to" | "part">, skipId = "") {
  const listed = await supabase.from("leave_requests").select(COLS).eq("worker_id", workerId).in("status", ["cho", "nhan"]).lte("date_from", row.date_to).gte("date_to", row.date_from);
  if (listed.error) throw new Error(listed.error.message);
  return ((listed.data || []) as Record<string, unknown>[]).map(shaped).some((other) => other.id !== skipId && leaveOverlaps(row, other));
}

function sundayOk(value: string) {
  return DAY.test(value) && weekdayOf(value) === 0;
}

async function holidaysBetween(supabase: Db, from: string, to: string) {
  const found = await supabase.from("pay_holidays").select("holiday_on").gte("holiday_on", from).lte("holiday_on", to);
  if (found.error) return [];
  return ((found.data || []) as { holiday_on: string }[]).map((row) => String(row.holiday_on).slice(0, 10));
}

async function saturdayHalfOf(supabase: Db) {
  return (await loadShiftMarks(supabase)).officeSaturdayHalf !== false;
}

async function dayOptsOf(supabase: Db, workerId: string, from: string, to: string) {
  const [terms, holidays, saturdayHalf] = await Promise.all([
    supabase.from("pay_terms").select("khoi").eq("worker_id", workerId).maybeSingle(),
    holidaysBetween(supabase, from, to),
    saturdayHalfOf(supabase),
  ]);
  return { khoi: terms.error ? "" : String((terms.data as { khoi?: string | null } | null)?.khoi || ""), holidays, saturdayHalf };
}

async function sundayMonthClosed(supabase: Db, sunday: string) {
  const closed = await supabase.from("attendance_closes").select("period").eq("period", sunday.slice(0, 7)).maybeSingle();
  return !closed.error && Boolean(closed.data);
}

async function restProblem(supabase: Db, workerId: string, sunday: string, restDate: string) {
  if (!sundayOk(sunday)) return "Chọn Chủ nhật đã làm để gắn nghỉ bù.";
  if (await sundayMonthClosed(supabase, sunday)) return "Tháng của Chủ nhật này đã chốt. Chọn Chủ nhật khác.";
  const found = await supabase.from("comp_rest").select("rest_date").eq("worker_id", workerId).eq("sunday_date", sunday).maybeSingle();
  if (found.error) return found.error.message;
  const used = found.data ? String((found.data as { rest_date: string }).rest_date).slice(0, 10) : "";
  if (used && used !== restDate) return `Chủ nhật ${sunday} đã gắn nghỉ bù ngày ${used}.`;
  return "";
}

export async function GET(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const url = new URL(request.url);
  const today = todayInHoChiMinh();
  try {
    const access = await loadAccess(gate.supabase, gate.user.id);
    const review = canReviewAttendance(access.role, access.duties);
    const worker = await workerOf(gate.supabase, gate.user.id);
    if (url.searchParams.get("mine") === "1" || !review) {
      if (!worker) return jsonError("Chưa gắn hồ sơ nhân viên. Nhờ nhân sự gắn tài khoản với hồ sơ.", 400);
      const [listed, opts] = await Promise.all([
        gate.supabase.from("leave_requests").select(COLS).eq("worker_id", worker.id).gte("date_to", addDays(today, -90)).order("date_from", { ascending: false }).limit(100),
        dayOptsOf(gate.supabase, worker.id, addDays(today, -90), addDays(today, 365)),
      ]);
      if (listed.error) return failure(listed.error.message);
      return NextResponse.json({
        requests: ((listed.data || []) as Record<string, unknown>[]).map(shaped),
        ...opts,
        canReview: review,
        today,
      });
    }
    const from = DAY.test(url.searchParams.get("from") || "") ? String(url.searchParams.get("from")) : addDays(today, -31);
    const to = DAY.test(url.searchParams.get("to") || "") ? String(url.searchParams.get("to")) : addDays(today, 31);
    const [ranged, pending, workers, terms, holidays, saturdayHalf] = await Promise.all([
      readPages((start, end) => gate.supabase.from("leave_requests").select(COLS).lte("date_from", to).gte("date_to", from).order("date_from").range(start, end)),
      readPages((start, end) => gate.supabase.from("leave_requests").select(COLS).eq("status", "cho").order("date_from").range(start, end)),
      readPages((start, end) => gate.supabase.from("workers").select("id, full_name, kind, profile_id").order("full_name").range(start, end)),
      readPages((start, end) => gate.supabase.from("pay_terms").select("worker_id, khoi").range(start, end)),
      holidaysBetween(gate.supabase, from, addDays(to, 365)),
      saturdayHalfOf(gate.supabase),
    ]);
    if (ranged.error) return failure(ranged.error.message);
    if (pending.error) return failure(pending.error.message);
    if (workers.error) return jsonError(workers.error.message, 400);
    const workerRows = (workers.data || []) as { id: string; full_name: string; kind?: string | null; profile_id?: string | null }[];
    const names = new Map(workerRows.map((row) => [row.id, row.full_name]));
    const merged = new Map<string, LeaveRow>();
    for (const row of [...(ranged.data || []), ...(pending.data || [])] as Record<string, unknown>[]) merged.set(String(row.id), shaped(row));
    return NextResponse.json({
      requests: [...merged.values()].map((row) => ({ ...row, worker_name: names.get(row.worker_id) || "Nhân viên" })),
      people: workerRows.filter((row) => row.profile_id || row.kind !== "nhan_cong").map((row) => ({ id: row.id, name: row.full_name })),
      khoiOf: Object.fromEntries(((terms.error ? [] : terms.data || []) as { worker_id: string; khoi?: string | null }[]).map((row) => [row.worker_id, row.khoi || ""])),
      holidays,
      saturdayHalf,
      canReview: true,
      today,
    });
  } catch (err) {
    return failure(err instanceof Error ? err.message : "Không tải được đơn nghỉ.");
  }
}

export async function POST(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const action = String(body?.action || "");
  try {
    const access = await loadAccess(gate.supabase, gate.user.id);
    const review = canReviewAttendance(access.role, access.duties);
    const now = new Date().toISOString();

    if (action === "gui" || action === "nhap_ho") {
      if (action === "nhap_ho" && !review) return jsonError("Bạn không có quyền nhập đơn nghỉ hộ.", 403);
      const workerId = action === "nhap_ho" ? String(body?.worker_id || "") : (await workerOf(gate.supabase, gate.user.id))?.id || "";
      if (!workerId) return jsonError(action === "nhap_ho" ? "Chọn người nghỉ." : "Chưa gắn hồ sơ nhân viên. Nhờ nhân sự gắn tài khoản với hồ sơ.", 400);
      const input = {
        date_from: String(body?.date_from || "").slice(0, 10),
        date_to: String(body?.date_to || body?.date_from || "").slice(0, 10),
        part: String(body?.part || "ca_ngay"),
        reason: String(body?.reason || ""),
      };
      const wrong = checkLeaveInput(input);
      if (wrong) return jsonError(wrong, 400);
      if (leaveTotal(input, await dayOptsOf(gate.supabase, workerId, input.date_from, input.date_to)) <= 0) {
        return jsonError("Những ngày đã chọn không có ngày làm việc. Chọn lại ngày nghỉ.", 400);
      }
      const sunday = String(body?.sunday_date || "").slice(0, 10);
      const linkRest = action === "nhap_ho" && input.reason === "nghi_bu";
      if (linkRest) {
        const problem = await restProblem(gate.supabase, workerId, sunday, input.date_from);
        if (problem) return jsonError(problem, 400);
      }
      if (await closedMonth(gate.supabase, input)) return jsonError("Tháng này đã chốt công. Không gửi đơn nghỉ.", 400);
      if (await clashes(gate.supabase, workerId, input)) return jsonError("Đã có đơn nghỉ trùng ngày này.", 400);
      const saved = await gate.supabase.from("leave_requests").insert({
        worker_id: workerId,
        ...input,
        note: String(body?.note || "").trim(),
        sunday_date: linkRest ? sunday : null,
        status: action === "nhap_ho" ? "nhan" : "cho",
        created_by: gate.user.id,
        reviewed_by: action === "nhap_ho" ? gate.user.id : null,
        reviewed_at: action === "nhap_ho" ? now : null,
      }).select("id").single();
      if (saved.error) return failure(saved.error.message);
      if (linkRest) {
        const rest = await gate.supabase.from("comp_rest").upsert({ worker_id: workerId, rest_date: input.date_from, sunday_date: sunday }, { onConflict: "worker_id,sunday_date" });
        if (rest.error) {
          await gate.supabase.from("leave_requests").update({ status: "huy" }).eq("id", (saved.data as { id: string }).id);
          return jsonError(rest.error.message, 400);
        }
      }
      return NextResponse.json(saved.data);
    }

    const id = String(body?.id || "");
    const found = await gate.supabase.from("leave_requests").select(COLS).eq("id", id).maybeSingle();
    if (found.error) return failure(found.error.message);
    if (!found.data) return jsonError("Không thấy đơn nghỉ.", 404);
    const row = shaped(found.data as Record<string, unknown>);
    if (await closedMonth(gate.supabase, row)) return jsonError("Tháng này đã chốt công. Không sửa đơn nghỉ.", 400);

    if (action === "duyet") {
      if (!review) return jsonError("Bạn không có quyền duyệt đơn nghỉ.", 403);
      if (row.status !== "cho") return jsonError("Đơn này đã xử lý.", 400);
      const status = body?.status === "nhan" ? "nhan" : "khong";
      const reviewNote = String(body?.review_note || "").trim();
      if (status === "khong" && !reviewNote) return jsonError("Không nhận thì ghi lý do ngắn.", 400);
      const sunday = String(body?.sunday_date || "").slice(0, 10);
      const linkRest = status === "nhan" && row.reason === "nghi_bu";
      if (status === "nhan") {
        if (await clashes(gate.supabase, row.worker_id, row, row.id)) return jsonError("Người này đã có đơn nghỉ trùng ngày.", 400);
        if (linkRest) {
          const problem = await restProblem(gate.supabase, row.worker_id, sunday, row.date_from);
          if (problem) return jsonError(problem, 400);
        }
      }
      const saved = await gate.supabase.from("leave_requests").update({
        status,
        review_note: reviewNote || null,
        sunday_date: linkRest ? sunday : null,
        reviewed_by: gate.user.id,
        reviewed_at: now,
      }).eq("id", row.id);
      if (saved.error) return failure(saved.error.message);
      if (linkRest) {
        const rest = await gate.supabase.from("comp_rest").upsert({ worker_id: row.worker_id, rest_date: row.date_from, sunday_date: sunday }, { onConflict: "worker_id,sunday_date" });
        if (rest.error) {
          await gate.supabase.from("leave_requests").update({ status: "cho", sunday_date: null, reviewed_by: null, reviewed_at: null }).eq("id", row.id);
          return jsonError(rest.error.message, 400);
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "huy") {
      const own = (await workerOf(gate.supabase, gate.user.id))?.id === row.worker_id;
      if (!review && !(own && row.status === "cho")) return jsonError("Chỉ hủy được đơn của bạn khi còn chờ duyệt.", 403);
      if (row.status !== "cho" && row.status !== "nhan") return jsonError("Đơn này đã đóng.", 400);
      if (row.status === "nhan" && row.reason === "nghi_bu" && row.sunday_date) {
        if (await sundayMonthClosed(gate.supabase, row.sunday_date)) return jsonError("Tháng của Chủ nhật này đã chốt. Không hủy đơn nghỉ bù.", 400);
        const rest = await gate.supabase.from("comp_rest").delete().eq("worker_id", row.worker_id).eq("sunday_date", row.sunday_date).eq("rest_date", row.date_from);
        if (rest.error) return jsonError(rest.error.message, 400);
      }
      const saved = await gate.supabase.from("leave_requests").update(
        review ? { status: "huy", reviewed_by: gate.user.id, reviewed_at: now } : { status: "huy" },
      ).eq("id", row.id);
      if (saved.error) return failure(saved.error.message);
      return NextResponse.json({ ok: true });
    }

    return jsonError("Không rõ việc cần làm.", 400);
  } catch (err) {
    return failure(err instanceof Error ? err.message : "Không lưu được đơn nghỉ.");
  }
}
