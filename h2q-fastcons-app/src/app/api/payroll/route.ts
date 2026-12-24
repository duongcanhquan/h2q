import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { requireAnyDuty } from "@/lib/data/people";
import { assertJournal } from "@/lib/construction/ledger";
import { payrollDate, payrollFor, payrollJournal, type PayTerms, type WorkDay } from "@/lib/construction/payroll";
import { canEditPersonPapers, canSeePayrollSafety, inferPaperKind, isPersonPaperKind, keepPaperFile, paperKindLabel, pickPaperForKind } from "@/lib/construction/papers";
import { payDaysFromAttendance, shiftCredit } from "@/lib/construction/staff-clock";
import { todayInHoChiMinh, workShift } from "@/lib/construction/rules";
import type { Json } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

const PERIOD = /^\d{4}-\d{2}$/;

type Worker = { id: string; full_name: string; role_title: string | null; phone: string | null };
type Terms = { worker_id: string; pay_kind: string; base_pay: number; standard_days: number; ot_weekday: number; ot_weekend: number; id_no: string | null; started_on: string | null; dossier_note: string | null; born_on?: string | null; address?: string | null; emergency_name?: string | null; emergency_phone?: string | null };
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
  people: { id: string; name: string; phone: string; idNo: string; bornOn: string; startedOn: string; basePay: number; safety: { expiresOn: string; title: string }[] }[],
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
      person.basePay ? "" : "mức lương",
      person.safety.length || safetyMissing || !seeSafety ? "" : "giấy an toàn",
    ].filter(Boolean);
    if (gaps.length) notes.push({ kind: "file", text: `${person.name} thiếu ${gaps.join(", ")}.` });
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

function daysOf(rows: Stamp[]): WorkDay[] {
  if (rows.some((row) => row.review_status || row.shift_kind || row.source === "tu_cham")) {
    return payDaysFromAttendance(rows);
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
    return { date: row.work_date, status: row.status === "Vắng" ? "Vắng" : shiftCredit({ start: row.start_time ? String(row.start_time).slice(0, 5) : "", end: row.end_time ? String(row.end_time).slice(0, 5) : "" }), overtimeMinutes };
  });
}

export async function GET(request: Request) {
  const gate = await requireAnyDuty(["nhan_su", "ke_toan", "ke_toan_truong"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const period = new URL(request.url).searchParams.get("period") || todayInHoChiMinh().slice(0, 7);
  if (!PERIOD.test(period)) return jsonError("Chọn tháng lương.", 400);
  const from = `${period}-01`;
  const to = payrollDate(period, "9999-12-31");
  const [workers, terms, stamps, adjustments, posted, safety] = await Promise.all([
    gate.supabase.from("workers").select("id, full_name, role_title, phone").order("full_name"),
    gate.supabase.from("pay_terms").select("worker_id, pay_kind, base_pay, standard_days, ot_weekday, ot_weekend, id_no, started_on, dossier_note, born_on, address, emergency_name, emergency_phone"),
    gate.supabase.from("attendance").select("worker_id, work_date, status, start_time, end_time, review_status, shift_kind, source, admin_edit").gte("work_date", from).lte("work_date", to),
    gate.supabase.from("pay_adjustments").select("worker_id, bonus, deduction, note").eq("period", period),
    gate.supabase.from("pay_posts").select("journal_code, amount").eq("period", period).maybeSingle(),
    gate.supabase.from("worker_safety").select("id, worker_id, title, issued_on, expires_on, note, kind, paper_no, file_url").order("expires_on"),
  ]);
  const safetyRows = safety.error && /kind|paper_no|file_url|schema cache|column/i.test(safety.error.message)
    ? await gate.supabase.from("worker_safety").select("id, worker_id, title, issued_on, expires_on, note").order("expires_on")
    : safety;
  const termRows = terms.error && /born_on|address|emergency|schema cache|column/i.test(terms.error.message)
    ? await gate.supabase.from("pay_terms").select("worker_id, pay_kind, base_pay, standard_days, ot_weekday, ot_weekend, id_no, started_on, dossier_note")
    : terms;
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
  const extraOf = new Map(((adjustments.data || []) as Adjust[]).map((row) => [row.worker_id, row]));
  const byWorker = new Map<string, Stamp[]>();
  for (const row of (stampRows.data || []) as Stamp[]) {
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
  const chief = access.role === "admin" || access.duties.includes("ke_toan_truong");
  const seeSafety = canSeePayrollSafety(access.role, access.duties);
  const shown = seeSafety ? people : people.map((person) => ({ ...person, safety: [] }));
  const book = (posted.data || null) as { journal_code: string; amount: number } | null;
  return NextResponse.json({
    period,
    people: shown,
    total: shown.reduce((sum, row) => sum + row.net, 0),
    journal: book && book.journal_code !== "DANG-GHI" ? book.journal_code : "",
    watch: watchList(seeSafety ? people : shown, seeSafety ? papers : [], period, book && book.journal_code !== "DANG-GHI" ? book.journal_code : "", todayInHoChiMinh(), Boolean(terms.error) || Boolean(safetyRows.error), seeSafety),
    canEdit: access.role === "admin" || access.duties.includes("nhan_su") || chief,
    canEditSafety: canEditPersonPapers(access.role, access.duties),
    canSeeSafety: seeSafety,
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
      };
      let saved = await gate.supabase.from("pay_terms").upsert(row).select("worker_id").single();
      if (saved.error && /born_on|address|emergency|schema cache|column/i.test(saved.error.message)) {
        const { born_on: _born, address: _address, emergency_name: _name, emergency_phone: _phone, ...plain } = row;
        saved = await gate.supabase.from("pay_terms").upsert(plain).select("worker_id").single();
        if (!saved.error) return NextResponse.json({ ...saved.data, message: "Đã lưu mức lương. Chạy file SQL hồ sơ nhân sự để lưu ngày sinh và người liên hệ." });
      }
      if (saved.error) return jsonError(missing(saved.error.message) ? "Chưa chạy file SQL lương trên Supabase." : saved.error.message, 400);
      return NextResponse.json(saved.data);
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
      return NextResponse.json(inserted.data);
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
