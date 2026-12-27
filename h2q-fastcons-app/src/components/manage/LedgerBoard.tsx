"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { GL_ACCOUNTS, debtStatement, GL_TEMPLATES, glMoney, incomeStatement, jobNote, moneyRows, vatLines, vatPosition, type DebtRow, type GlLineInput, type JobRow, type TrialRow } from "@/lib/construction/ledger";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { foldSearch } from "@/lib/construction/supplier-catalog";
import { ChoiceButtons } from "@/components/ui/ChoiceButtons";

type Line = { account: string; partner: string; project: string; debit: string; credit: string; plug?: boolean };
type Move = { journalId: string; code: string; date: string; description: string; sourceNo: string; imageUrl: string; account: string; partner: string; project: string; debit: number; credit: number; contra: string };
type ProjectOption = { code: string; name: string; status: string };
type Check = { level: "ok" | "warn"; text: string };

const money = (value: number) => new Intl.NumberFormat("vi-VN").format(Math.round(value || 0));
const emptyLine = (account = "111"): Line => ({ account, partner: "", project: "", debit: "", credit: "" });
const today = todayInHoChiMinh();

const TABS = ["ghi", "nhat-ky", "so-cai", "can-doi", "cong-no", "cong-trinh", "bao-cao", "kiem-soat"] as const;
type LedgerTab = (typeof TABS)[number];

export function LedgerBoard() {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("tab");
  const [tab, setTab] = useState<LedgerTab>(TABS.includes(asked as LedgerTab) ? asked as LedgerTab : "ghi");
  const [chief, setChief] = useState(false);
  const [known, setKnown] = useState(false);
  const [from, setFrom] = useState(`${today.slice(0, 4)}-01-01`);
  const [to, setTo] = useState(today);
  const [date, setDate] = useState(today);
  const [description, setDescription] = useState("");
  const [sourceNo, setSourceNo] = useState("");
  const [image, setImage] = useState("");
  const [lines, setLines] = useState<Line[]>([emptyLine("111"), emptyLine("131")]);
  const [moves, setMoves] = useState<Move[]>([]);
  const [trial, setTrial] = useState<TrialRow[]>([]);
  const [debts, setDebts] = useState<DebtRow[]>([]);
  const [checks, setChecks] = useState<Check[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [closing, setClosing] = useState<GlLineInput[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [query, setQuery] = useState("");
  const [vatKind, setVatKind] = useState<"mua" | "ban">("mua");
  const [vatBase, setVatBase] = useState("152");
  const [vatMode, setVatMode] = useState<"net" | "gross">("net");
  const [vatAmount, setVatAmount] = useState("");
  const [vatRate, setVatRate] = useState(10);
  const [vatPartner, setVatPartner] = useState("");
  const [vatProject, setVatProject] = useState("");
  const [account, setAccount] = useState("111");
  const [fund, setFund] = useState<number | null>(null);
  const [fundNote, setFundNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function load(start = from, end = to, force = false) {
    const entry = await getJson(`/api/ledger?from=${start}&to=${end}`, force);
    const body = (entry.body || {}) as { message?: string; lines?: Move[]; trial?: TrialRow[]; debts?: DebtRow[]; checks?: Check[]; jobs?: JobRow[]; projects?: ProjectOption[]; closing?: GlLineInput[] };
    if (!entry.ok) throw new Error(body.message || "Không tải được sổ cái.");
    setMoves(body.lines || []);
    setTrial(body.trial || []);
    setDebts(body.debts || []);
    setChecks(body.checks || []);
    setJobs(body.jobs || []);
    setClosing(body.closing || []);
    setProjects(body.projects || []);
    const session = await getJson("/api/auth/session");
    const who = (session.body || {}) as { app_role?: string; duties?: string[] };
    setChief(who.app_role === "superadmin" || (who.duties || []).includes("ke_toan_truong"));
    setKnown(true);
    const cash = await fetch("/api/cash?book=van_phong", { credentials: "include" });
    if (cash.ok) {
      const book = (await cash.json()) as { balance?: number };
      setFund(Number(book.balance || 0));
      setFundNote("");
    } else {
      setFund(null);
      setFundNote("Quỹ văn phòng chỉ kế toán trưởng hoặc giám đốc mở được.");
    }
  }

  useEffect(() => {
    const next = TABS.includes(asked as LedgerTab) ? asked as LedgerTab : "ghi";
    setTab(next);
  }, [asked]);

  useEffect(() => {
    load().catch((err: unknown) => setError(err instanceof Error ? err.message : "Không tải được sổ cái.")).finally(() => setLoading(false));
  }, []);

  function openTab(next: LedgerTab) {
    const safe = next === "kiem-soat" && known && !chief ? "bao-cao" : next;
    setTab(safe);
    router.replace(safe === "ghi" ? "/accounting" : `/accounting?tab=${safe}`);
  }

  useEffect(() => {
    if (known && !chief && (asked === "kiem-soat" || tab === "kiem-soat")) openTab("bao-cao");
  }, [asked, chief, known]);

  function applyTemplate(id: string) {
    const template = GL_TEMPLATES.find((item) => item.id === id);
    if (!template) return;
    setLines(template.lines.map((line) => ({ account: line.account, partner: "", project: "", debit: "", credit: "" })));
    setDescription(template.label);
  }

  function fillClose() {
    const proposed = closing;
    if (proposed.length < 2) {
      setError("Không còn số dư doanh thu, chi phí hoặc TK 911 để kết chuyển.");
      return;
    }
    setError("");
    setLines(proposed.map((line) => ({
      account: line.account,
      partner: line.partner || "",
      project: line.project || "",
      debit: line.debit ? String(line.debit) : "",
      credit: line.credit ? String(line.credit) : "",
    })));
    setDescription("Kết chuyển xác định kết quả kinh doanh");
    setDate(to);
    openTab("ghi");
    setDone("Đã lập bút toán kết chuyển theo số dư cuối kỳ. Kiểm tra từng dòng rồi bấm Ghi sổ.");
  }

  function applyVat() {
    try {
      const proposed = vatLines({
        kind: vatKind,
        baseAccount: vatBase,
        mode: vatMode,
        amount: glMoney(vatAmount),
        rate: vatRate,
        partner: vatPartner.trim(),
        project: vatProject.trim(),
      });
      setLines(proposed.map((line) => ({
        account: line.account,
        partner: line.partner || "",
        project: line.project || "",
        debit: line.debit ? String(line.debit) : "",
        credit: line.credit ? String(line.credit) : "",
      })));
      setDescription(vatKind === "mua" ? "Mua vào có thuế" : "Doanh thu xây lắp có thuế");
      setSourceNo("");
      setError("");
      setDone("Đã điền tiền hàng, thuế và tổng thanh toán. Kiểm tra đối tượng, công trình rồi bấm Ghi sổ.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tính được thuế.");
    }
  }

  function reverse(book: { code: string; description: string; sourceNo: string; imageUrl: string; rows: Move[] }) {
    setLines(book.rows.map((row) => ({
      account: row.account,
      partner: row.partner,
      project: row.project,
      debit: row.credit ? String(row.credit) : "",
      credit: row.debit ? String(row.debit) : "",
    })));
    setDescription(`Đảo ${book.code}: ${book.description}`);
    setSourceNo(book.sourceNo);
    setImage(book.imageUrl);
    setDate(today);
    openTab("ghi");
    setError("");
    setDone(`Đã lập bút toán đảo của ${book.code}. Kiểm tra ngày rồi bấm Ghi sổ.`);
  }

  function plugCapital() {
    const body = lines.filter((line) => !line.plug);
    const debit = body.reduce((sum, line) => sum + (glMoney(line.debit) || 0), 0);
    const credit = body.reduce((sum, line) => sum + (glMoney(line.credit) || 0), 0);
    const gap = debit - credit;
    if (!gap) {
      setLines(body);
      setDone("Các dòng đã cân. Không cần dòng vốn.");
      return;
    }
    setLines([...body, { account: "411", partner: "", project: "", debit: gap < 0 ? String(-gap) : "", credit: gap > 0 ? String(gap) : "", plug: true }]);
    setDescription(description || "Số dư đầu kỳ");
    setDone("Đã thêm dòng vốn chủ sở hữu để cân số dư đầu kỳ.");
  }

  function applyPeriod(kind: "month" | "quarter" | "year") {
    const [year, month] = today.split("-").map(Number);
    let start = `${year}-01-01`;
    if (kind === "month") start = `${today.slice(0, 7)}-01`;
    if (kind === "quarter") {
      const quarter = Math.floor((month - 1) / 3) * 3 + 1;
      start = `${year}-${String(quarter).padStart(2, "0")}-01`;
    }
    setFrom(start);
    setTo(today);
    load(start, today, true).catch((err: unknown) => setError(err instanceof Error ? err.message : "Không tải được sổ cái."));
  }

  function downloadCsv() {
    const rows = [["Tài khoản", "Tên", "Dư đầu Nợ", "Dư đầu Có", "Phát sinh Nợ", "Phát sinh Có", "Dư cuối Nợ", "Dư cuối Có"]];
    for (const row of trial) rows.push([row.code, row.name, String(row.openDebit), String(row.openCredit), String(row.periodDebit), String(row.periodCredit), String(row.closeDebit), String(row.closeCredit)]);
    const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, "\"\"")}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `can-doi-so-phat-sinh-${from}-${to}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function downloadReport() {
    const result = incomeStatement(moves, from, to);
    const vat = vatPosition(trial);
    const rows: string[][] = [
      ["Báo cáo tài chính nội bộ", from, to],
      ["Chỉ tiêu", "Số tiền"],
      ...result.map((row) => [row.label, String(row.amount)]),
      ["Thuế GTGT được khấu trừ trong kỳ", String(vat.deductible)],
      ["Thuế GTGT phải nộp trong kỳ", String(vat.collected)],
      ["Thuế còn phải nộp", String(vat.payable)],
      ["Tiền", "Đầu kỳ", "Thu", "Chi", "Cuối kỳ"],
      ...moneyRows(trial).map((row) => [row.name, String(row.open), String(row.received), String(row.paid), String(row.close)]),
      ["Công trình", "Doanh thu", "Giá vốn", "Lãi gộp", "Dở dang", "Ghi chú"],
      ...jobs.map((job) => [job.project, String(job.revenue), String(job.cogs), String(job.gross), String(job.wip), jobNote(job)]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, "\"\"")}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `bao-cao-${from}-${to}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function onPhoto(file: File) {
    setError("");
    const { compressImageFile } = await import("@/lib/media/compress");
    const slim = await compressImageFile(file);
    const body = new FormData();
    body.set("file", slim, slim.name);
    const response = await fetch("/api/photos?folder=hoa-don", { method: "POST", body, credentials: "include" });
    const saved = (await response.json().catch(() => ({}))) as { message?: string; file_url?: string };
    if (!response.ok || !saved.file_url) {
      setError(saved.message || "Không lưu được ảnh hóa đơn.");
      return;
    }
    setImage(saved.file_url);
  }

  async function post() {
    setBusy(true);
    setError("");
    setDone("");
    const response = await fetch("/api/ledger", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date,
        description,
        source_no: sourceNo,
        image_url: image,
        lines: lines.map((line) => ({ account: line.account, partner: line.partner, project: line.project, debit: glMoney(line.debit), credit: glMoney(line.credit) })),
      }),
    });
    const body = (await response.json().catch(() => ({}))) as { message?: string; code?: string };
    setBusy(false);
    if (!response.ok) {
      setError(body.message || "Không ghi được bút toán.");
      return;
    }
    setDone(`Đã ghi ${body.code}. Bút toán đã ghi không sửa. Muốn đổi thì ghi bút toán đảo.`);
    setDescription("");
    setSourceNo("");
    setImage("");
    invalidate("/api/ledger");
    await load(from, to, true).catch(() => undefined);
    openTab("nhat-ky");
  }

  const journals: { id: string; code: string; date: string; description: string; sourceNo: string; imageUrl: string; rows: Move[] }[] = [];
  const needle = foldSearch(query);
  for (const move of moves) {
    let book = journals.find((item) => item.id === move.journalId);
    if (!book) {
      book = { id: move.journalId, code: move.code, date: move.date, description: move.description, sourceNo: move.sourceNo, imageUrl: move.imageUrl, rows: [] };
      journals.push(book);
    }
    book.rows.push(move);
  }
  const visibleJournals = journals.filter((book) => {
    if (!needle) return true;
    const haystack = foldSearch([book.code, book.date, book.description, book.sourceNo, ...book.rows.flatMap((row) => [row.account, row.partner, row.project, row.contra])].join(" "));
    return haystack.includes(needle);
  });
  const income = incomeStatement(moves, from, to);
  const ledger = trial.find((row) => row.code === account);
  const accountMoves = moves.filter((move) => move.account === account);
  const cashBook = trial.find((row) => row.code === "111");
  const cashBalance = (cashBook?.closeDebit || 0) - (cashBook?.closeCredit || 0);

  const periodOn = (kind: "month" | "quarter" | "year") => {
    const [year, month] = today.split("-").map(Number);
    let start = `${year}-01-01`;
    if (kind === "month") start = `${today.slice(0, 7)}-01`;
    if (kind === "quarter") start = `${year}-${String(Math.floor((month - 1) / 3) * 3 + 1).padStart(2, "0")}-01`;
    return from === start && to === today;
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs font-semibold text-slate-500">Từ ngày
            <input className="field" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="text-xs font-semibold text-slate-500">Đến ngày
            <input className="field" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </label>
          <button type="button" className="btn btn-primary text-sm" onClick={() => load(from, to, true).catch((err: unknown) => setError(err instanceof Error ? err.message : "Không tải được sổ cái."))}>Xem kỳ</button>
          {([["month", "Tháng này"], ["quarter", "Quý này"], ["year", "Năm nay"]] as const).map(([kind, label]) => (
            <button key={kind} type="button" data-quiet className={`min-h-11 rounded-full px-4 text-sm font-bold ${periodOn(kind) ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-800 ring-1 ring-slate-200"}`} onClick={() => applyPeriod(kind)}>{label}</button>
          ))}
        </div>
        <div className="phone-actions flex flex-wrap items-center gap-2">
          <button type="button" data-quiet className="btn btn-secondary text-sm" onClick={downloadCsv}>Tải cân đối</button>
          <Link className="btn btn-secondary text-sm" href="/cash">Sổ quỹ</Link>
          <Link className="btn btn-secondary text-sm" href="/cash?tab=thanh-toan">Thanh toán</Link>
          <Link className="btn btn-secondary text-sm" href="/stock">Kho</Link>
        </div>
      </div>
      <nav className="desk-tabs ledger-tabs" aria-label="Sổ kế toán">
        {([["ghi", "Ghi sổ"], ["so-cai", "Xem sổ"], ["bao-cao", "Báo cáo"]] as const).map(([id, label]) => {
          const on = id === "ghi" ? tab === "ghi" || tab === "nhat-ky" : id === "bao-cao" ? tab === "bao-cao" || tab === "kiem-soat" : tab === "so-cai" || tab === "can-doi" || tab === "cong-no" || tab === "cong-trinh";
          return <button key={id} type="button" className={on ? "is-on" : ""} onClick={() => openTab(id)}>{label}</button>;
        })}
      </nav>
      {tab === "so-cai" || tab === "can-doi" || tab === "cong-no" || tab === "cong-trinh" ? (
        <div className="phone-chips flex flex-wrap gap-2">
          {([["so-cai", "Sổ cái"], ["can-doi", "Cân đối"], ["cong-no", "Công nợ"], ["cong-trinh", "Công trình"]] as const).map(([id, label]) => (
            <button key={id} type="button" className={`min-h-11 rounded-full px-4 text-sm font-bold ${tab === id ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-800 ring-1 ring-slate-200"}`} onClick={() => openTab(id)}>{label}</button>
          ))}
        </div>
      ) : null}
      <datalist id="ledger-projects">
        {projects.map((project) => <option key={project.code} value={project.code}>{project.name}</option>)}
      </datalist>
      {error ? <ErrorBanner message={error} /> : null}
      {done ? <p className="rounded-2xl bg-[#FFF7ED] px-3 py-2 text-sm text-[#9A3412]">{done}</p> : null}
      {loading ? <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang mở sổ cái…</p> : null}

      {tab === "ghi" || tab === "nhat-ky" ? (
        <section className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <form className="space-y-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200" onSubmit={(event) => { event.preventDefault(); void post(); }}>
            <div className="rounded-xl bg-[#FFF7ED] p-3">
              <h2 className="text-sm font-bold text-[#9A3412]">Điền thuế GTGT</h2>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-[8rem_8rem_9rem_8rem_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className={`btn min-h-12 ${vatKind === "mua" ? "btn-primary" : "btn-secondary"}`} onClick={() => setVatKind("mua")}>Mua vào</button>
                <button type="button" className={`btn min-h-12 ${vatKind === "ban" ? "btn-primary" : "btn-secondary"}`} onClick={() => setVatKind("ban")}>Bán ra</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className={`btn min-h-12 ${vatMode === "net" ? "btn-primary" : "btn-secondary"}`} onClick={() => setVatMode("net")}>Giá chưa thuế</button>
                <button type="button" className={`btn min-h-12 ${vatMode === "gross" ? "btn-primary" : "btn-secondary"}`} onClick={() => setVatMode("gross")}>Tổng thanh toán</button>
              </div>
              <input className="field" inputMode="numeric" placeholder="Số tiền" value={vatAmount} onChange={(event) => setVatAmount(event.target.value)} />
              <div className="grid grid-cols-4 gap-2">
                {[0, 5, 8, 10].map((rate) => (
                  <button key={rate} type="button" className={`btn min-h-12 ${vatRate === rate ? "btn-primary" : "btn-secondary"}`} onClick={() => setVatRate(rate)}>{rate}%</button>
                ))}
              </div>
              <input className="field" placeholder="Nhà cung cấp hoặc chủ đầu tư" value={vatPartner} onChange={(event) => setVatPartner(event.target.value)} />
              <ProjectField projects={projects} value={vatProject} onChange={setVatProject} />
              {vatKind === "mua" ? (
                <div className="grid grid-cols-3 gap-2">
                  {["152", "154", "156", "211", "242", "642"].map((code) => (
                    <button key={code} type="button" className={`btn min-h-12 ${vatBase === code ? "btn-primary" : "btn-secondary"}`} onClick={() => setVatBase(code)}>{code}</button>
                  ))}
                </div>
              ) : null}
              <button type="button" data-quiet className="btn btn-secondary text-sm" onClick={applyVat}>Điền vào bút toán</button>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">Mẫu ghi sổ</p>
              <div className="phone-chips flex flex-wrap gap-2">
                {GL_TEMPLATES.map((item) => (
                  <button key={item.id} type="button" data-quiet className="min-h-11 rounded-full bg-slate-100 px-3 text-sm font-semibold text-slate-800" onClick={() => applyTemplate(item.id)}>{item.label}</button>
                ))}
              </div>
              {chief ? (
                <div className="phone-actions flex flex-wrap gap-2">
                  <button type="button" data-quiet className="min-h-11 rounded-full bg-[#FFF7ED] px-3 text-sm font-bold text-[#9A3412] ring-1 ring-[#FDBA74]" onClick={fillClose}>Kết chuyển theo số dư</button>
                  <button type="button" data-quiet className="min-h-11 rounded-full bg-white px-3 text-sm font-bold text-slate-900 ring-1 ring-slate-400" onClick={plugCapital}>Cân số dư vào vốn</button>
                </div>
              ) : null}
            </div>
            <div className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_10rem]">
              <label className="text-xs text-slate-500">Ngày ghi sổ
                <input className="field" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
              </label>
              <label className="text-xs text-slate-500">Diễn giải
                <input className="field" value={description} onChange={(event) => setDescription(event.target.value)} required placeholder="Nội dung nghiệp vụ" />
              </label>
              <label className="text-xs text-slate-500">Số hóa đơn
                <input className="field" value={sourceNo} onChange={(event) => setSourceNo(event.target.value)} placeholder="Nếu có" />
              </label>
            </div>
            <div className="list-rows space-y-2">
              {lines.map((line, index) => (
                <div key={index} className="grid gap-2 rounded-xl p-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_7rem_7rem]">
                  <label className="text-xs font-semibold text-slate-500">Tài khoản
                    <ChoiceButtons label="Tài khoản" value={line.account} changeLabel="Đổi tài khoản" options={GL_ACCOUNTS.map((item) => ({ id: item.code, label: item.name, hint: item.code }))} onChange={(account) => setLines((rows) => rows.map((item, at) => at === index ? { ...item, account } : item))} />
                  </label>
                  <label className="text-xs font-semibold text-slate-500">{line.account === "112" ? "Ngân hàng" : "Đối tượng"}
                    <input className="field" placeholder={line.account === "112" ? "Ngân hàng" : "Đối tượng công nợ"} value={line.partner} onChange={(event) => setLines((rows) => rows.map((item, at) => at === index ? { ...item, partner: event.target.value } : item))} />
                  </label>
                  <label className="text-xs font-semibold text-slate-500">Công trình
                    <ProjectField projects={projects} value={line.project} onChange={(code) => setLines((rows) => rows.map((item, at) => at === index ? { ...item, project: code } : item))} />
                  </label>
                  <label className="text-xs font-semibold text-slate-500">Nợ
                    <input className="field tabular-nums" inputMode="numeric" placeholder="0" value={line.debit} onChange={(event) => setLines((rows) => rows.map((item, at) => at === index ? { ...item, debit: event.target.value, credit: event.target.value ? "" : item.credit } : item))} />
                  </label>
                  <label className="text-xs font-semibold text-slate-500">Có
                    <input className="field tabular-nums" inputMode="numeric" placeholder="0" value={line.credit} onChange={(event) => setLines((rows) => rows.map((item, at) => at === index ? { ...item, credit: event.target.value, debit: event.target.value ? "" : item.debit } : item))} />
                  </label>
                </div>
              ))}
            </div>
            <div className="phone-actions flex flex-wrap gap-2">
              <button type="button" data-quiet className="btn btn-secondary text-sm" onClick={() => setLines((rows) => [...rows, emptyLine()])}>Thêm dòng</button>
              <button type="submit" className="btn btn-primary text-sm" disabled={busy}>{busy ? "Đang ghi…" : "Ghi sổ"}</button>
            </div>
          </form>
          <aside className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <h2 className="section-title">Hóa đơn</h2>
            <p className="text-sm text-slate-600">Chụp ảnh làm chứng từ gốc. Kế toán đọc số tiền và số hóa đơn rồi gõ vào bút toán.</p>
            <label className="btn btn-secondary cursor-pointer text-sm">
              {image ? "Đổi ảnh" : "Chụp hóa đơn"}
              <input className="hidden" type="file" accept="image/*" capture="environment" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void onPhoto(file); }} />
            </label>
            {image ? <a href={image} target="_blank" rel="noreferrer"><img src={image} alt="Hóa đơn" className="mt-2 aspect-[4/3] w-full rounded-xl object-cover" /></a> : null}
          </aside>
        </section>
      ) : null}

      {tab === "ghi" || tab === "nhat-ky" ? (
        <section className="space-y-3">
          <h2 className="section-title">Nhật ký trong kỳ</h2>
          <input className="field max-w-xl" placeholder="Tìm số chứng từ, hóa đơn, đối tượng, công trình" value={query} onChange={(event) => setQuery(event.target.value)} />
          <div className="list-rows overflow-hidden rounded-2xl ring-1 ring-slate-200">
            {visibleJournals.map((book) => (
              <article key={book.id} className="border-b border-slate-200 px-3 py-3 last:border-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-950">{book.date} · {book.code}{book.sourceNo ? ` · HĐ ${book.sourceNo}` : ""}</p>
                  <button type="button" data-quiet className="btn btn-secondary text-sm" onClick={() => reverse(book)}>Đảo bút toán</button>
                </div>
                <p className="mt-1 text-sm text-slate-700">{book.description}</p>
                <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-2 text-sm sm:gap-x-3">
                  <span className="text-xs font-bold tracking-wide text-slate-500 uppercase">Tài khoản</span>
                  <span className="text-right text-xs font-bold tracking-wide text-slate-500 uppercase">Nợ</span>
                  <span className="text-right text-xs font-bold tracking-wide text-slate-500 uppercase">Có</span>
                  {book.rows.map((row, index) => (
                    <span key={index} className="contents">
                      <span className="min-w-0 break-words border-t border-slate-200 py-1 text-slate-800">{row.account}{row.contra ? ` / ${row.contra}` : ""}{row.partner ? ` · ${row.partner}` : ""}{row.project ? ` · ${row.project}` : ""}</span>
                      <span className="border-t border-slate-200 py-1 text-right font-semibold tabular-nums">{row.debit ? money(row.debit) : ""}</span>
                      <span className="border-t border-slate-200 py-1 text-right font-semibold tabular-nums">{row.credit ? money(row.credit) : ""}</span>
                    </span>
                  ))}
                </div>
                {book.imageUrl ? <a className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-[#9A3412]" href={book.imageUrl} target="_blank" rel="noreferrer">Xem hóa đơn</a> : null}
              </article>
            ))}
            {visibleJournals.length === 0 ? <p className="px-3 py-6 text-sm text-slate-500">Kỳ này chưa có bút toán.</p> : null}
          </div>
        </section>
      ) : null}

      {tab === "so-cai" ? (
        <section className="space-y-3">
          <ChoiceButtons label="Tài khoản" value={account} changeLabel="Đổi tài khoản" options={GL_ACCOUNTS.map((item) => ({ id: item.code, label: item.name, hint: item.code }))} onChange={setAccount} />
          <div className="phone-table overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="bg-[#0F172A] text-left text-white">
                <tr><th className="px-3 py-2">Ngày</th><th className="px-3 py-2">Chứng từ</th><th className="px-3 py-2">Diễn giải</th><th className="px-3 py-2">Đối ứng</th><th className="px-3 py-2 text-right">Nợ</th><th className="px-3 py-2 text-right">Có</th></tr>
              </thead>
              <tbody className="list-rows">
                <tr className="tone-keep border-t border-slate-200 bg-slate-100 font-semibold">
                  <td className="px-3 py-2" colSpan={4} data-label="">Số dư đầu kỳ</td>
                  <td className="px-3 py-2 text-right tabular-nums" data-label="Nợ">{money(ledger?.openDebit || 0)}</td>
                  <td className="px-3 py-2 text-right tabular-nums" data-label="Có">{money(ledger?.openCredit || 0)}</td>
                </tr>
                {accountMoves.map((row, index) => (
                  <tr key={`${row.journalId}-${index}`} className="border-t border-slate-100">
                    <td className="px-3 py-2" data-label="Ngày">{row.date}</td>
                    <td className="px-3 py-2" data-label="Chứng từ">{row.code}</td>
                    <td className="px-3 py-2" data-label="Diễn giải">{row.description}{row.partner ? ` · ${row.partner}` : ""}{row.project ? ` · ${row.project}` : ""}</td>
                    <td className="px-3 py-2" data-label="Đối ứng">{row.contra}</td>
                    <td className="px-3 py-2 text-right tabular-nums" data-label="Nợ">{money(row.debit)}</td>
                    <td className="px-3 py-2 text-right tabular-nums" data-label="Có">{money(row.credit)}</td>
                  </tr>
                ))}
                <tr className="tone-keep border-t border-slate-200 bg-[#FFF7ED] font-semibold">
                  <td className="px-3 py-2" colSpan={4} data-label="">Cộng phát sinh</td>
                  <td className="px-3 py-2 text-right tabular-nums" data-label="Nợ">{money(ledger?.periodDebit || 0)}</td>
                  <td className="px-3 py-2 text-right tabular-nums" data-label="Có">{money(ledger?.periodCredit || 0)}</td>
                </tr>
                <tr className="tone-keep border-t border-slate-200 bg-[#FFF7ED] font-semibold">
                  <td className="px-3 py-2" colSpan={4} data-label="">Số dư cuối kỳ</td>
                  <td className="px-3 py-2 text-right tabular-nums" data-label="Nợ">{money(ledger?.closeDebit || 0)}</td>
                  <td className="px-3 py-2 text-right tabular-nums" data-label="Có">{money(ledger?.closeCredit || 0)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {tab === "can-doi" ? <TrialTable rows={trial} /> : null}

      {tab === "cong-trinh" ? (
        <section className="list-rows grid gap-3 lg:grid-cols-2">
          {jobs.map((job) => {
            const name = projects.find((project) => project.code === job.project)?.name;
            return (
              <article key={job.project} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                <h2 className="text-sm font-semibold text-slate-950">{job.project}{name ? ` · ${name}` : ""}</h2>
                <p className="mt-2 flex justify-between text-sm"><span>Doanh thu</span><b>{money(job.revenue)}</b></p>
                <p className="mt-1 flex justify-between text-sm"><span>Giá vốn</span><b>{money(job.cogs)}</b></p>
                <p className="mt-1 flex justify-between text-sm"><span>Lãi gộp</span><b>{money(job.gross)}</b></p>
                <p className="mt-1 flex justify-between text-sm"><span>Chi phí đưa vào công trình</span><b>{money(job.charged)}</b></p>
                <p className="mt-1 flex justify-between text-sm"><span>Chi phí dở dang cuối kỳ</span><b>{money(job.wip)}</b></p>
              </article>
            );
          })}
          {jobs.length === 0 ? <p className="text-sm text-slate-500">Chưa có bút toán gắn mã công trình. TK 154, 511 và 632 bắt buộc chọn công trình.</p> : null}
        </section>
      ) : null}

      {tab === "cong-no" ? (
        <section className="list-rows grid gap-3 lg:grid-cols-2">
          {GL_ACCOUNTS.filter((item) => item.debt).map((item) => {
            const rows = debts.filter((debt) => debt.account === item.code);
            return (
              <article key={item.code} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                <h2 className="text-sm font-semibold text-slate-950">{item.code} · {item.name}</h2>
                {rows.map((row) => (
                  <p key={`${row.account}-${row.partner}`} className="mt-2 flex justify-between gap-3 text-sm">
                    <span>{row.partner || "Chưa ghi đối tượng"}</span>
                    <b>{money(row.closeDebit || row.closeCredit)}{row.closeCredit ? " Có" : " Nợ"}</b>
                  </p>
                ))}
                {rows.length === 0 ? <p className="mt-2 text-sm text-slate-500">Không còn số dư.</p> : null}
              </article>
            );
          })}
        </section>
      ) : null}

      {tab === "bao-cao" ? (
        <FinanceReport
          from={from}
          to={to}
          trial={trial}
          debts={debts}
          jobs={jobs}
          projects={projects}
          income={income}
          onDownload={downloadReport}
        />
      ) : null}

      {tab === "bao-cao" && chief ? (
        <section className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="list-rows space-y-2">
            {checks.map((check) => (
              <p key={check.text} className={`tone-keep rounded-2xl px-3 py-2 text-sm ${check.level === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-[#FFF7ED] text-[#9A3412]"}`}>{check.text}</p>
            ))}
          </div>
          <aside className="space-y-3">
            <div className="rounded-2xl bg-white p-3 text-sm ring-1 ring-slate-200">
              <h2 className="section-title">Kết quả trước thuế</h2>
              {income.map((row) => (
                <p key={row.label} className={`mt-1 flex justify-between gap-3 ${row.label === "Lãi trước thuế" || row.label === "Lãi gộp" ? "font-semibold" : ""}`}><span>{row.label}</span><b>{money(row.amount)}</b></p>
              ))}
              <p className="mt-2 text-slate-600">Số này lấy phát sinh trong kỳ, không gồm bút toán kết chuyển vào TK 911.</p>
            </div>
            <div className="rounded-2xl bg-white p-3 text-sm ring-1 ring-slate-200">
            <h2 className="section-title">Đối chiếu tiền mặt</h2>
            <p className="mt-2">Số dư TK 111 cuối kỳ: <b>{money(cashBalance)}</b></p>
            {fund !== null ? <p className="mt-1">Quỹ văn phòng hiện tại: <b>{money(fund)}</b></p> : null}
            {fund !== null ? <p className="mt-1">Chênh lệch: <b>{money(cashBalance - fund)}</b></p> : null}
            <p className="mt-2 text-slate-600">{fundNote || "Hai số chỉ khớp khi mọi phiếu thu, phiếu chi đã được ghi vào sổ cái, kỳ báo cáo kết thúc hôm nay, và không có quỹ công trình nằm ngoài TK 111."}</p>
            <p className="mt-2 text-slate-600">Phiếu kho không tự ghi TK 152 và TK 154. Giá trị vật tư trên sổ cái đúng khi kế toán đã ghi bút toán nhập, xuất.</p>
            {chief ? <button type="button" data-quiet className="btn btn-secondary mt-3 text-sm" onClick={fillClose}>Lập kết chuyển</button> : <p className="mt-2 text-slate-600">Kết chuyển và ghi vốn do kế toán trưởng hoặc giám đốc thực hiện.</p>}
            </div>
          </aside>
        </section>
      ) : null}
    </div>
  );
}

function FinanceReport({
  from,
  to,
  trial,
  debts,
  jobs,
  projects,
  income,
  onDownload,
}: {
  from: string;
  to: string;
  trial: TrialRow[];
  debts: DebtRow[];
  jobs: JobRow[];
  projects: ProjectOption[];
  income: { label: string; amount: number }[];
  onDownload: () => void;
}) {
  const profit = income.find((row) => row.label === "Lãi trước thuế")?.amount || 0;
  const vat = vatPosition(trial);
  const cash = moneyRows(trial);
  const sum = (key: keyof TrialRow) => trial.reduce((total, row) => total + Number(row[key]), 0);
  const balanced = sum("periodDebit") === sum("periodCredit") && sum("closeDebit") === sum("closeCredit");
  const ranked = [...jobs].sort((a, b) => Number(Boolean(jobNote(b))) - Number(Boolean(jobNote(a))) || a.gross - b.gross);
  const debtBooks = ["131", "331", "141", "334"].map((code) => ({
    code,
    name: GL_ACCOUNTS.find((account) => account.code === code)?.name || code,
    rows: debtStatement(debts, code),
  })).filter((book) => book.rows.length);
  return (
    <div className="space-y-3">
      <section className="rounded-2xl bg-[#0F172A] p-4 text-white">
        <p className="text-sm text-slate-300">{from} đến {to}</p>
        <p className="mt-1 text-2xl font-semibold">{profit < 0 ? "Lỗ" : "Lãi"} {money(Math.abs(profit))}</p>
        <p className="mt-1 text-sm text-slate-300">{balanced ? "Sổ cái cân." : "Sổ cái đang lệch. Xem Kiểm soát trước khi dùng số này."}</p>
        <button type="button" data-quiet className="btn btn-secondary mt-3 text-sm" onClick={onDownload}>Tải báo cáo</button>
      </section>
      <section className="list-rows grid gap-3 lg:grid-cols-2">
        <article className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
          <h2 className="section-title">Kết quả kinh doanh</h2>
          {income.map((row) => (
            <p key={row.label} className={`mt-1 flex justify-between gap-3 text-sm ${row.label === "Lãi trước thuế" || row.label === "Lãi gộp" ? "font-semibold" : ""}`}>
              <span>{row.label}</span><b>{money(row.amount)}</b>
            </p>
          ))}
          <p className="mt-2 text-sm text-slate-500">Không gồm bút toán đã kết chuyển vào TK 911.</p>
        </article>
        <article className="space-y-3">
          <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <h2 className="section-title">Tiền</h2>
            {cash.map((row) => (
              <div key={row.code} className="mt-3 border-t border-slate-100 pt-2 text-sm text-slate-700">
                <p className="font-semibold text-slate-950">{row.code} · {row.name}</p>
                <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <p>Đầu<b className="block tabular-nums">{money(row.open)}</b></p>
                  <p>Thu<b className="block tabular-nums">{money(row.received)}</b></p>
                  <p>Chi<b className="block tabular-nums">{money(row.paid)}</b></p>
                  <p>Cuối<b className="block tabular-nums">{money(row.close)}</b></p>
                </div>
              </div>
            ))}
            {cash.length === 0 ? <p className="mt-2 text-sm text-slate-500">Chưa phát sinh tiền mặt hoặc tiền gửi.</p> : null}
          </div>
          <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <h2 className="section-title">Thuế GTGT trong kỳ</h2>
            <p className="mt-2 flex justify-between text-sm"><span>Đầu vào được khấu trừ</span><b>{money(vat.deductible)}</b></p>
            <p className="mt-1 flex justify-between text-sm"><span>Đầu ra phải nộp</span><b>{money(vat.collected)}</b></p>
            <p className="mt-1 flex justify-between text-sm font-semibold"><span>{vat.payable >= 0 ? "Còn phải nộp" : "Còn được khấu trừ"}</span><b>{money(Math.abs(vat.payable))}</b></p>
          </div>
        </article>
      </section>
      <section className="list-rows grid gap-3 lg:grid-cols-2">
        {debtBooks.map((book) => (
          <article key={book.code} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <h2 className="text-sm font-semibold text-slate-950">{book.code} · {book.name}</h2>
            {book.rows.map((row) => (
              <div key={row.partner} className="mt-3 border-t border-slate-100 pt-2 text-sm text-slate-700">
                <p className="font-semibold text-slate-950">{row.partner}</p>
                <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <p>Đầu<b className="block tabular-nums">{money(row.open)}</b></p>
                  <p>Tăng<b className="block tabular-nums">{money(row.increase)}</b></p>
                  <p>Giảm<b className="block tabular-nums">{money(row.decrease)}</b></p>
                  <p>Cuối<b className="block tabular-nums">{money(row.close)}</b></p>
                </div>
              </div>
            ))}
          </article>
        ))}
      </section>
      <section className="list-rows grid gap-3 lg:grid-cols-2">
        {ranked.map((job) => {
          const name = projects.find((project) => project.code === job.project)?.name;
          const note = jobNote(job);
          return (
            <article key={job.project} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              <h2 className="text-sm font-semibold text-slate-950">{job.project}{name ? ` · ${name}` : ""}</h2>
              <p className="mt-2 flex justify-between text-sm"><span>Doanh thu</span><b>{money(job.revenue)}</b></p>
              <p className="mt-1 flex justify-between text-sm"><span>Giá vốn</span><b>{money(job.cogs)}</b></p>
              <p className="mt-1 flex justify-between text-sm font-semibold"><span>Lãi gộp</span><b>{money(job.gross)}</b></p>
              <p className="mt-1 flex justify-between text-sm"><span>Chi phí dở dang cuối kỳ</span><b>{money(job.wip)}</b></p>
              {note ? <p className="mt-2 rounded-xl bg-[#FFF7ED] px-2 py-1 text-sm text-[#9A3412]">{note}</p> : null}
            </article>
          );
        })}
        {ranked.length === 0 ? <p className="text-sm text-slate-500">Chưa có nghiệp vụ gắn công trình trong kỳ.</p> : null}
      </section>
    </div>
  );
}

function ProjectField({ value, onChange }: { projects: ProjectOption[]; value: string; onChange: (code: string) => void }) {
  return <input className="field" list="ledger-projects" placeholder="Mã công trình" value={value} onChange={(event) => onChange(event.target.value)} />;
}

function TrialTable({ rows }: { rows: TrialRow[] }) {
  const sum = (key: keyof TrialRow) => rows.reduce((total, row) => total + Number(row[key]), 0);
  const keys = ["openDebit", "openCredit", "periodDebit", "periodCredit", "closeDebit", "closeCredit"] as const;
  const labels = {
    openDebit: "Dư đầu Nợ",
    openCredit: "Dư đầu Có",
    periodDebit: "Phát sinh Nợ",
    periodCredit: "Phát sinh Có",
    closeDebit: "Dư cuối Nợ",
    closeCredit: "Dư cuối Có",
  } as const;
  return (
    <section className="phone-table overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
      <table className="w-full min-w-[52rem] text-sm">
        <thead className="bg-[#0F172A] text-left text-white">
          <tr>
            <th className="px-3 py-2">Tài khoản</th>
            <th className="px-3 py-2 text-right">Dư đầu Nợ</th>
            <th className="px-3 py-2 text-right">Dư đầu Có</th>
            <th className="px-3 py-2 text-right">Phát sinh Nợ</th>
            <th className="px-3 py-2 text-right">Phát sinh Có</th>
            <th className="px-3 py-2 text-right">Dư cuối Nợ</th>
            <th className="px-3 py-2 text-right">Dư cuối Có</th>
          </tr>
        </thead>
        <tbody className="list-rows">
          {rows.map((row) => (
            <tr key={row.code} className="border-t border-slate-100">
              <td className="px-3 py-2" data-label="Tài khoản">{row.code} · {row.name}</td>
              {keys.map((key) => <td key={key} className="px-3 py-2 text-right tabular-nums" data-label={labels[key]}>{money(Number(row[key]))}</td>)}
            </tr>
          ))}
          <tr className="tone-keep border-t border-slate-200 bg-[#FFF7ED] font-semibold">
            <td className="px-3 py-2" data-label="Tài khoản">Cộng</td>
            {keys.map((key) => <td key={key} className="px-3 py-2 text-right tabular-nums" data-label={labels[key]}>{money(sum(key))}</td>)}
          </tr>
        </tbody>
      </table>
      {rows.length === 0 ? <p className="px-3 py-6 text-sm text-slate-500">Chưa phát sinh.</p> : null}
    </section>
  );
}
