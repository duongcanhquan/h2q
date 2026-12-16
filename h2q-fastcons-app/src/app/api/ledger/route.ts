import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { requireAnyDuty, requireDuty } from "@/lib/data/people";
import { GL_ACCOUNTS, assertJournal, bookChecks, debtBalances, glMoney, jobResults, proposeClose, trialBalance, withContra, type BookLine, type GlLineInput } from "@/lib/construction/ledger";
import { isCalendarDay } from "@/lib/construction/rules";

export const runtime = "nodejs";

type Journal = { id: string; code: string; voucher_date: string; description: string; source_no?: string | null; image_url: string | null; seq: number };
type Line = { journal_id: string; account_code: string; partner: string; project_code?: string | null; debit: number; credit: number };

const LEDGER_TTL_MS = 15_000;
const ledgerCache = new Map<string, { at: number; body: unknown }>();

export async function GET(request: Request) {
  const gate = await requireAnyDuty(["ke_toan", "ke_toan_truong"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const url = new URL(request.url);
  const from = String(url.searchParams.get("from") || "").slice(0, 10);
  const to = String(url.searchParams.get("to") || "").slice(0, 10);
  if (!isCalendarDay(from) || !isCalendarDay(to) || from > to) return jsonError("Chọn kỳ báo cáo từ ngày đến ngày.", 400);

  const cached = ledgerCache.get(`${from}|${to}`);
  if (cached && Date.now() - cached.at < LEDGER_TTL_MS) return NextResponse.json(cached.body);

  const withSource = await gate.supabase.from("gl_journals").select("id, seq, code, voucher_date, description, source_no, image_url").lte("voucher_date", to).order("voucher_date").order("seq");
  const journals = withSource.error && /source_no/i.test(withSource.error.message)
    ? await gate.supabase.from("gl_journals").select("id, seq, code, voucher_date, description, image_url").lte("voucher_date", to).order("voucher_date").order("seq")
    : withSource;
  const journalRows = (journals.data || []) as Journal[];
  const lineRows: Line[] = [];
  let lineError = journals.error ? null : await readLines(gate.supabase, journalRows.map((row) => row.id), lineRows);
  const lines = { data: lineRows, error: lineError };
  const projects = await gate.supabase.from("projects").select("code, name, status").order("code");
  if (journals.error) return jsonError(/schema cache|does not exist/i.test(journals.error.message) ? "Chưa chạy file SQL sổ cái trên Supabase." : journals.error.message, 400);
  if (lines.error) return jsonError(lines.error.message, 400);

  const books = new Map(((journals.data || []) as Journal[]).map((book) => [book.id, book]));
  const posted: BookLine[] = ((lines.data || []) as Line[]).flatMap((row) => {
    const book = books.get(row.journal_id);
    if (!book) return [];
    return [{
      journalId: book.id,
      code: book.code,
      date: book.voucher_date,
      description: book.description,
      sourceNo: book.source_no || "",
      imageUrl: book.image_url || "",
      account: row.account_code,
      partner: row.partner || "",
      project: row.project_code || "",
      debit: Number(row.debit),
      credit: Number(row.credit),
    }];
  });
  const trial = trialBalance(posted, from, to);
  const debts = debtBalances(posted, from, to);
  const body = {
    accounts: GL_ACCOUNTS,
    from,
    to,
    lines: withContra(posted.filter((row) => row.date >= from && row.date <= to)),
    projects: ((projects.data || []) as { code: string; name: string; status: string }[]).map((project) => ({ code: project.code, name: project.name, status: project.status })),
    jobs: jobResults(posted, from, to),
    closing: proposeClose(trial, posted, to),
    trial,
    debts,
    checks: bookChecks(trial, debts),
  };
  ledgerCache.set(`${from}|${to}`, { at: Date.now(), body });
  return NextResponse.json(body);
}

async function readLines(supabase: NonNullable<Awaited<ReturnType<typeof requireAnyDuty>>["supabase"]>, ids: string[], into: Line[]) {
  if (!ids.length) return null;
  let columns = "journal_id, account_code, partner, project_code, debit, credit";
  for (let i = 0; i < ids.length; i += 120) {
    const chunk = ids.slice(i, i + 120);
    let part = await supabase.from("gl_lines").select(columns).in("journal_id", chunk);
    if (part.error && /project_code/i.test(part.error.message)) {
      columns = "journal_id, account_code, partner, debit, credit";
      part = await supabase.from("gl_lines").select(columns).in("journal_id", chunk);
    }
    if (part.error) return part.error;
    into.push(...((part.data || []) as unknown as Line[]));
  }
  return null;
}

export async function POST(request: Request) {
  const gate = await requireDuty("ke_toan");
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as { date?: string; description?: string; source_no?: string; image_url?: string; lines?: { account?: string; partner?: string; project?: string; debit?: unknown; credit?: unknown }[] } | null;
  const date = String(body?.date || "").slice(0, 10);
  if (!isCalendarDay(date)) return jsonError("Ngày chứng từ không hợp lệ.", 400);
  const lines: GlLineInput[] = (body?.lines || []).map((line) => ({
    account: String(line.account || "").trim(),
    partner: String(line.partner || "").trim(),
    project: String(line.project || "").trim(),
    debit: glMoney(line.debit),
    credit: glMoney(line.credit),
  }));
  try {
    assertJournal(lines);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Bút toán không hợp lệ.", 400);
  }
  if (lines.some((line) => line.account === "411" || line.account === "421" || line.account === "911")) {
    const chief = await requireDuty("ke_toan_truong");
    if (!chief.user) return chief.response;
  }
  const posted = await gate.supabase.rpc("post_gl_journal", {
    p_body: {
      date,
      description: String(body?.description || "").trim(),
      source_no: String(body?.source_no || "").trim(),
      image_url: String(body?.image_url || "").trim(),
      lines,
    },
  });
  if (posted.error) {
    const message = /schema cache|does not exist|post_gl_journal/i.test(posted.error.message)
      ? "Chưa chạy file SQL sổ cái trên Supabase."
      : posted.error.message;
    return jsonError(message, 400);
  }
  ledgerCache.clear();
  return NextResponse.json(posted.data);
}
