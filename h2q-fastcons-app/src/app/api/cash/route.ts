import { NextResponse } from "next/server";
import { jsonError, readPages, requireUser } from "@/lib/data/field";
import { assignedIds, requireAnyDuty, requireDuty } from "@/lib/data/people";
import { assertCashDisbursement, cashAmount, cashBalance, cashEntryKind, isCalendarDay } from "@/lib/construction/rules";
import type { CashBookRow, CashEntryRow, Json, ProjectRecord } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

async function bookRef(supabase: NonNullable<Awaited<ReturnType<typeof requireUser>>["supabase"]>, ref: string, userId: string) {
  if (ref === "van_phong") {
    const found = await supabase.from("cash_books").select("*").is("project_id", null).maybeSingle();
    if (found.error) return { error: found.error.message, book: null };
    return { error: null, book: (found.data as CashBookRow | null) };
  }
  const project = await supabase.from("projects").select("id, code, name").eq("code", ref).maybeSingle();
  if (project.error) return { error: project.error.message, book: null };
  const row = project.data as Pick<ProjectRecord, "id" | "code" | "name"> | null;
  if (!row) return { error: "Không tìm thấy công trình.", book: null, missing: true };
  const scope = await assignedIds(supabase, userId);
  if (scope && !scope.has(row.id)) return { error: "Không tìm thấy công trình.", book: null, missing: true };
  const found = await supabase.from("cash_books").select("*").eq("project_id", row.id).maybeSingle();
  if (found.error) return { error: found.error.message, book: null };
  return { error: null, book: (found.data as CashBookRow | null), name: row.name };
}

export async function GET(request: Request) {
  const ref = new URL(request.url).searchParams.get("book") || "";
  if (!ref) return jsonError("Chọn quỹ.", 400);
  const gate = ref === "van_phong" ? await requireAnyDuty(["ke_toan_truong"]) : await requireDuty("ke_toan");
  if (!gate.user || !gate.supabase) return gate.response;

  const found = await bookRef(gate.supabase, ref, gate.user.id);
  if (found.error && "missing" in found) return jsonError(found.error, 404);
  if (found.error) return jsonError(found.error, 400);
  const book = found.book;
  const opening = book ? Number(book.opening_balance) : 0;
  const openingOn = book?.opening_on || "";
  const entriesRes = book
    ? await readPages((start, end) => gate.supabase.from("cash_entries").select("id, code, kind, book_date, voucher_date, description, counterparty, amount").eq("book_id", book.id).order("book_date").order("created_at").range(start, end))
    : { data: [], error: null };
  if (entriesRes.error) return jsonError(entriesRes.error.message, 400);
  let running = opening;
  const entries = ((entriesRes.data || []) as CashEntryRow[]).map((row) => {
    const kind = cashEntryKind(row.kind);
    const amount = Number(row.amount);
    running = cashBalance(running, [{ kind, amount }]);
    return {
      id: row.id,
      code: row.code,
      kind,
      bookDate: row.book_date,
      voucherDate: row.voucher_date,
      description: row.description,
      counterparty: row.counterparty,
      amount,
      balance: running,
    };
  });
  return NextResponse.json({
    name: book?.name || ("name" in found ? found.name : "Quỹ văn phòng"),
    opening,
    openingOn,
    balance: running,
    entries,
  });
}

export async function POST(request: Request) {
  const gate = await requireDuty("ke_toan");
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as {
    action?: string;
    book?: string;
    kind?: string;
    bookDate?: string;
    voucherDate?: string;
    description?: string;
    counterparty?: string;
    toBook?: string;
    amount?: number;
    openingBalance?: number;
    openingOn?: string;
  } | null;
  const book = String(body?.book || "").trim();
  if (!book) return jsonError("Chọn quỹ.", 400);
  if (book === "van_phong" || String(body?.toBook || "") === "van_phong") {
    const chief = await requireAnyDuty(["ke_toan_truong"]);
    if (!chief.user || !chief.supabase) return chief.response;
  }

  if (body?.action === "opening") {
    const openingOn = String(body.openingOn || "");
    if (!isCalendarDay(openingOn)) return jsonError("Ngày không hợp lệ.", 400);
    const opened = await bookRef(gate.supabase, book, gate.user.id);
    if (opened.error && "missing" in opened) return jsonError(opened.error, 404);
    if (opened.error) return jsonError(opened.error, 400);
    let opening = 0;
    try {
      opening = Math.round(Number(body.openingBalance ?? 0));
      if (!Number.isFinite(opening) || opening < 0) throw new Error("Tồn đầu phải là số tiền không âm.");
    } catch (err) {
      return jsonError(err instanceof Error ? err.message : "Tồn đầu phải là số tiền không âm.", 400);
    }
    const saved = await gate.supabase.rpc("set_cash_opening", {
      p_body: { book, opening_balance: opening, opening_on: openingOn } as Json,
    });
    if (saved.error) return jsonError(saved.error.message, 400);
    return NextResponse.json(saved.data);
  }

  if (body?.action === "transfer") {
    const fromBook = await bookRef(gate.supabase, book, gate.user.id);
    if (fromBook.error && "missing" in fromBook) return jsonError(fromBook.error, 404);
    if (fromBook.error) return jsonError(fromBook.error, 400);
    const toRef = String(body.toBook || "");
    if (toRef && toRef !== "van_phong") {
      const toBook = await bookRef(gate.supabase, toRef, gate.user.id);
      if (toBook.error && "missing" in toBook) return jsonError(toBook.error, 404);
      if (toBook.error) return jsonError(toBook.error, 400);
    }
    const posted = await gate.supabase.rpc("post_cash_transfer", {
      p_body: {
        from_book: book,
        to_book: String(body.toBook || ""),
        book_date: String(body.bookDate || ""),
        amount: Number(body.amount || 0),
        description: String(body.description || ""),
      } as Json,
    });
    if (posted.error) return jsonError(posted.error.message, 400);
    return NextResponse.json(posted.data);
  }

  const kind = body?.kind === "chi" || body?.kind === "tam_ung" || body?.kind === "hoan_ung" || body?.kind === "thu" ? body.kind : "";
  if (!kind) return jsonError("Chọn thu hoặc chi.", 400);
  const counterparty = String(body?.counterparty || "").trim();
  if (!counterparty) return jsonError("Nhập người nộp hoặc người nhận.", 400);
  const bookDate = String(body?.bookDate || "");
  const voucherDate = String(body?.voucherDate || "");
  if (!isCalendarDay(bookDate) || !isCalendarDay(voucherDate)) return jsonError("Ngày không hợp lệ.", 400);
  const description = String(body?.description || "").trim();
  if (!description) return jsonError("Nhập diễn giải.", 400);
  let amount = 0;
  try {
    amount = cashAmount(Number(body?.amount));
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Số tiền phải lớn hơn 0.", 400);
  }

  const found = await bookRef(gate.supabase, book, gate.user.id);
  if (found.error && "missing" in found) return jsonError(found.error, 404);
  if (found.error) return jsonError(found.error, 400);
  if (found.book && bookDate < found.book.opening_on) return jsonError("Ngày ghi sổ không trước ngày tồn đầu.", 400);
  if ((kind === "chi" || kind === "tam_ung") && found.book) {
    const prior = await gate.supabase.from("cash_entries").select("kind, amount").eq("book_id", found.book.id);
    if (prior.error) return jsonError(prior.error.message, 400);
    const balance = cashBalance(
      Number(found.book.opening_balance),
      ((prior.data || []) as Pick<CashEntryRow, "kind" | "amount">[]).map((row) => ({
        kind: cashEntryKind(row.kind),
        amount: Number(row.amount),
      })),
    );
    try {
      assertCashDisbursement(balance, amount);
    } catch (err) {
      return jsonError(err instanceof Error ? err.message : "Không đủ tiền trong quỹ.", 400);
    }
  }

  const posted = await gate.supabase.rpc("post_cash_entry", {
    p_body: {
      book,
      kind,
      amount,
        description,
        counterparty,
      book_date: bookDate,
      voucher_date: voucherDate,
    } as Json,
  });
  if (posted.error) return jsonError(posted.error.message, 400);
  return NextResponse.json(posted.data);
}
