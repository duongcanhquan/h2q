import { NextResponse } from "next/server";
import { jsonError, readPages, requireUser } from "@/lib/data/field";
import { loadAccess } from "@/lib/data/people";
import { canReviewAttendance } from "@/lib/construction/duties";
import { claimHours, monthEnd } from "@/lib/construction/month-staff";
import { claimPhotoOk, claimPhotoUrls, pastClaimDay } from "@/lib/construction/claim-photo";
import { loadShiftMarks } from "@/lib/data/pay";
import { todayInHoChiMinh } from "@/lib/construction/rules";

export const runtime = "nodejs";

function missing(message: string) {
  return /staff_claims|schema cache|does not exist/i.test(message);
}

function missingPhoto(message: string) {
  return /photo_1|photo_2/i.test(message);
}

const CLAIM_SQL = "Chưa chạy file SQL nhân sự lương trên Supabase. Dán file 20261227121000_run_hr_payroll.sql rồi tải lại.";
const PHOTO_SQL = "Chưa chạy file SQL ảnh yêu cầu trên Supabase. Dán file 20261227201000_run_claim_photo.sql rồi tải lại.";

async function workerOf(supabase: { from: (table: string) => { select: (cols: string) => { eq: (col: string, value: string) => { maybeSingle: () => Promise<{ data: { id: string } | null; error: { message: string } | null }> } } } }, userId: string) {
  const found = await supabase.from("workers").select("id").eq("profile_id", userId).maybeSingle();
  if (found.error) throw new Error(found.error.message);
  return found.data;
}

async function monthClosed(supabase: { from: (table: string) => { select: (cols: string) => { eq: (col: string, value: string) => { maybeSingle: () => Promise<{ data: unknown; error: { message: string } | null }> } } } }, period: string) {
  const closed = await supabase.from("attendance_closes").select("period").eq("period", period).maybeSingle();
  if (closed.error) return false;
  return Boolean(closed.data);
}

export async function GET(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const access = await loadAccess(gate.supabase, gate.user.id);
  const url = new URL(request.url);
  const period = url.searchParams.get("period") || todayInHoChiMinh().slice(0, 7);
  const mineOnly = url.searchParams.get("mine") === "1";
  const review = canReviewAttendance(access.role, access.duties);
  try {
    const worker = await workerOf(gate.supabase as never, gate.user.id);
    if ((!review || mineOnly) && !worker) return jsonError("Chưa gắn hồ sơ nhân viên.", 400);
    const listed = await readPages((start, end) => {
      let query = gate.supabase.from("staff_claims").select("id, worker_id, work_date, kind, project_id, note, time_from, time_to, hours, status, review_note, photo_1, photo_2").gte("work_date", `${period}-01`).lte("work_date", monthEnd(period)).order("work_date", { ascending: false }).range(start, end);
      if ((!review || mineOnly) && worker) query = query.eq("worker_id", worker.id);
      return query;
    });
    const fallback = listed.error && missingPhoto(listed.error.message)
      ? await readPages((start, end) => {
        let query = gate.supabase.from("staff_claims").select("id, worker_id, work_date, kind, project_id, note, time_from, time_to, hours, status, review_note").gte("work_date", `${period}-01`).lte("work_date", monthEnd(period)).order("work_date", { ascending: false }).range(start, end);
        if ((!review || mineOnly) && worker) query = query.eq("worker_id", worker.id);
        return query;
      })
      : listed;
    if (fallback.error) return jsonError(missing(fallback.error.message) ? CLAIM_SQL : fallback.error.message, 400);
    return NextResponse.json({ claims: fallback.data || [], canReview: review, closed: await monthClosed(gate.supabase as never, period) });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được yêu cầu.", 400);
  }
}

export async function POST(request: Request) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const access = await loadAccess(gate.supabase, gate.user.id);
  try {
    if (body?.kind === "review") {
      if (!canReviewAttendance(access.role, access.duties)) return jsonError("Bạn không có quyền duyệt công.", 403);
      const id = String(body.id || "");
      const status = body.status === "nhan" ? "nhan" : "khong";
      if (status === "khong" && !String(body.review_note || "").trim()) return jsonError("Không nhận thì ghi lý do ngắn.", 400);
      const found = await gate.supabase.from("staff_claims").select("id, worker_id, work_date, kind, project_id, time_from, time_to, hours, status").eq("id", id).maybeSingle();
      if (found.error) return jsonError(missing(found.error.message) ? CLAIM_SQL : found.error.message, 400);
      const claim = found.data as { id: string; worker_id: string; work_date: string; kind: string; project_id: string | null; time_from: string | null; time_to: string | null; hours: number; status: string } | null;
      if (!claim) return jsonError("Không thấy yêu cầu.", 404);
      if (await monthClosed(gate.supabase as never, String(claim.work_date).slice(0, 7))) return jsonError("Tháng này đã chốt.", 400);
      const hours = body.hours != null ? Number(body.hours) : Number(claim.hours) || claimHours(String(body.time_from || claim.time_from || ""), String(body.time_to || claim.time_to || ""));
      if (!Number.isFinite(hours) || hours < 0 || hours > 24) return jsonError("Giờ làm thêm từ 0 đến 24.", 400);
      if (status === "nhan" && claim.kind === "lam_them") {
        const taken = await gate.supabase.from("staff_claims").select("id").eq("worker_id", claim.worker_id).eq("work_date", String(claim.work_date).slice(0, 10)).eq("kind", "lam_them").eq("status", "nhan").neq("id", claim.id).limit(1);
        if (taken.error && !missing(taken.error.message) && !missingPhoto(taken.error.message)) return jsonError(taken.error.message, 400);
        if ((taken.data || []).length) return jsonError("Ngày này đã có làm thêm đã nhận.", 400);
      }
      if (status === "nhan" && claim.kind === "sua_ngay") {
        const start = String(body.time_from || claim.time_from || "").slice(0, 5);
        const end = String(body.time_to || claim.time_to || "").slice(0, 5);
        if (!start || !end) return jsonError("Điền giờ vào-ra rồi mới chấp nhận.", 400);
        const stamp = await gate.supabase.from("attendance").select("id, admin_edit, project_id").eq("worker_id", claim.worker_id).eq("work_date", String(claim.work_date).slice(0, 10)).eq("shift_kind", "ca").maybeSingle();
        if (stamp.data && (stamp.data as { admin_edit?: boolean }).admin_edit && body.confirm_edit !== true) {
          return jsonError("Ngày này admin đã sửa. Xác nhận sửa nếu vẫn muốn đè.", 400);
        }
        const { shiftCredit } = await import("@/lib/construction/staff-clock");
        const terms = await gate.supabase.from("pay_terms").select("khoi").eq("worker_id", claim.worker_id).maybeSingle();
        const khoi = terms.error ? "" : String((terms.data as { khoi?: string | null } | null)?.khoi || "");
        const marks = await loadShiftMarks(gate.supabase);
        const statusDay = shiftCredit({ start, end, date: String(claim.work_date).slice(0, 10), khoi, marks });
        const dayPatch = {
          start_time: start,
          end_time: end,
          status: statusDay,
          admin_edit: true,
          review_status: statusDay === "Vắng" ? "phu_quyet" : "dong_y",
        };
        if (stamp.data) {
          const written = await gate.supabase.from("attendance").update(dayPatch).eq("id", (stamp.data as { id: string }).id);
          if (written.error) return jsonError(written.error.message, 400);
        } else {
          let projectId = String(claim.project_id || "");
          if (!projectId) {
            const punch = await gate.supabase.from("staff_punches").select("project_id").eq("worker_id", claim.worker_id).eq("work_date", String(claim.work_date).slice(0, 10)).limit(1);
            projectId = String(((punch.data || []) as { project_id?: string }[])[0]?.project_id || "");
          }
          if (!projectId) return jsonError("Chưa có dự án để ghi ngày này.", 400);
          const created = await gate.supabase.from("attendance").insert({
            worker_id: claim.worker_id,
            project_id: projectId,
            work_date: String(claim.work_date).slice(0, 10),
            source: "tu_cham",
            shift_kind: "ca",
            created_by: gate.user.id,
            ...dayPatch,
          });
          if (created.error) return jsonError(created.error.message, 400);
        }
      }
      const saved = await gate.supabase.from("staff_claims").update({
        status,
        hours,
        time_from: String(body.time_from || claim.time_from || "") || null,
        time_to: String(body.time_to || claim.time_to || "") || null,
        review_note: String(body.review_note || "").trim() || null,
        reviewed_by: gate.user.id,
        reviewed_at: new Date().toISOString(),
      }).eq("id", id);
      if (saved.error) return jsonError(saved.error.message, 400);
      return NextResponse.json({ ok: true });
    }
    const worker = await workerOf(gate.supabase as never, gate.user.id);
    if (!worker) return jsonError("Chưa gắn hồ sơ nhân viên.", 400);
    const workDate = String(body?.work_date || "").slice(0, 10);
    const kind = body?.claim_kind === "sua_ngay" ? "sua_ngay" : "lam_them";
    const note = String(body?.note || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate)) return jsonError("Chọn ngày.", 400);
    if (!note) return jsonError(kind === "lam_them" ? "Ghi làm gì." : "Ghi lý do.", 400);
    if (await monthClosed(gate.supabase as never, workDate.slice(0, 7))) return jsonError("Tháng này đã chốt. Không gửi yêu cầu.", 400);
    const timeFrom = String(body?.time_from || "").slice(0, 5);
    const timeTo = String(body?.time_to || "").slice(0, 5);
    if (kind === "lam_them" && (!timeFrom || !timeTo)) return jsonError("Ghi giờ từ-đến.", 400);
    if (kind === "lam_them" && !String(body?.project_id || "").trim()) return jsonError("Chọn dự án.", 400);
    const today = todayInHoChiMinh();
    if (kind === "lam_them") {
      const taken = await gate.supabase.from("staff_claims").select("id, status").eq("worker_id", worker.id).eq("work_date", workDate).eq("kind", "lam_them").in("status", ["cho", "nhan"]).limit(2);
      if (taken.error && !missing(taken.error.message) && !missingPhoto(taken.error.message)) return jsonError(taken.error.message, 400);
      const rows = (taken.data || []) as { status?: string }[];
      if (rows.some((row) => row.status === "nhan")) return jsonError(workDate === today ? "Hôm nay đã nhận làm thêm." : "Ngày này đã nhận làm thêm.", 400);
      if (rows.some((row) => row.status === "cho")) return jsonError(workDate === today ? "Hôm nay đã gửi làm thêm. Đang chờ duyệt." : "Ngày này đã gửi làm thêm. Đang chờ duyệt.", 400);
    }
    const asked = pastClaimDay(workDate, today)
      ? [body?.photo_1, body?.photo_2].map((value) => String(value || "").trim()).filter(Boolean)
      : [];
    if (asked.some((url) => !claimPhotoOk(url, gate.user.id))) return jsonError("Ảnh minh chứng không hợp lệ.", 400);
    const photos = claimPhotoUrls(asked, gate.user.id);
    const row = {
      worker_id: worker.id,
      work_date: workDate,
      kind,
      project_id: String(body?.project_id || "") || null,
      note,
      time_from: timeFrom || null,
      time_to: timeTo || null,
      hours: claimHours(timeFrom, timeTo),
      status: "cho" as const,
      photo_1: photos[0] || null,
      photo_2: photos[1] || null,
    };
    let saved = await gate.supabase.from("staff_claims").insert(row).select("id").single();
    if (saved.error && missingPhoto(saved.error.message)) {
      if (photos.length) return jsonError(PHOTO_SQL, 400);
      saved = await gate.supabase.from("staff_claims").insert({
        worker_id: row.worker_id,
        work_date: row.work_date,
        kind: row.kind,
        project_id: row.project_id,
        note: row.note,
        time_from: row.time_from,
        time_to: row.time_to,
        hours: row.hours,
        status: row.status,
      }).select("id").single();
    }
    if (saved.error && /duplicate key|unique/i.test(saved.error.message) && kind === "lam_them") {
      return jsonError("Ngày này đã gửi làm thêm. Đang chờ duyệt.", 400);
    }
    if (saved.error) return jsonError(missing(saved.error.message) ? CLAIM_SQL : saved.error.message, 400);
    return NextResponse.json(saved.data);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được yêu cầu.", 400);
  }
}
