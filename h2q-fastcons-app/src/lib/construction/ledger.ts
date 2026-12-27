export type GlAccount = {
  code: string;
  name: string;
  normal: "no" | "co";
  kind: "bs" | "pl";
  debt?: boolean;
};

export const GL_ACCOUNTS: GlAccount[] = [
  { code: "111", name: "Tiền mặt", normal: "no", kind: "bs" },
  { code: "112", name: "Tiền gửi không kỳ hạn", normal: "no", kind: "bs" },
  { code: "128", name: "Đầu tư nắm giữ đến ngày đáo hạn", normal: "no", kind: "bs" },
  { code: "131", name: "Phải thu của khách hàng", normal: "no", kind: "bs", debt: true },
  { code: "133", name: "Thuế GTGT được khấu trừ", normal: "no", kind: "bs" },
  { code: "136", name: "Phải thu nội bộ", normal: "no", kind: "bs", debt: true },
  { code: "138", name: "Phải thu khác", normal: "no", kind: "bs", debt: true },
  { code: "141", name: "Tạm ứng", normal: "no", kind: "bs", debt: true },
  { code: "152", name: "Nguyên liệu, vật liệu", normal: "no", kind: "bs" },
  { code: "154", name: "Chi phí sản xuất, kinh doanh dở dang", normal: "no", kind: "bs" },
  { code: "156", name: "Hàng hóa", normal: "no", kind: "bs" },
  { code: "211", name: "Tài sản cố định hữu hình", normal: "no", kind: "bs" },
  { code: "214", name: "Hao mòn tài sản cố định", normal: "co", kind: "bs" },
  { code: "242", name: "Chi phí chờ phân bổ", normal: "no", kind: "bs" },
  { code: "331", name: "Phải trả cho người bán", normal: "co", kind: "bs", debt: true },
  { code: "333", name: "Thuế và các khoản phải nộp Nhà nước", normal: "co", kind: "bs" },
  { code: "334", name: "Phải trả người lao động", normal: "co", kind: "bs", debt: true },
  { code: "335", name: "Chi phí phải trả", normal: "co", kind: "bs" },
  { code: "338", name: "Phải trả, phải nộp khác", normal: "co", kind: "bs", debt: true },
  { code: "341", name: "Vay và nợ thuê tài chính", normal: "co", kind: "bs" },
  { code: "411", name: "Vốn đầu tư của chủ sở hữu", normal: "co", kind: "bs" },
  { code: "421", name: "Lợi nhuận sau thuế chưa phân phối", normal: "co", kind: "bs" },
  { code: "511", name: "Doanh thu bán hàng và cung cấp dịch vụ", normal: "co", kind: "pl" },
  { code: "515", name: "Doanh thu hoạt động tài chính", normal: "co", kind: "pl" },
  { code: "521", name: "Các khoản giảm trừ doanh thu", normal: "no", kind: "pl" },
  { code: "632", name: "Giá vốn hàng bán", normal: "no", kind: "pl" },
  { code: "635", name: "Chi phí tài chính", normal: "no", kind: "pl" },
  { code: "641", name: "Chi phí bán hàng", normal: "no", kind: "pl" },
  { code: "642", name: "Chi phí quản lý doanh nghiệp", normal: "no", kind: "pl" },
  { code: "711", name: "Thu nhập khác", normal: "co", kind: "pl" },
  { code: "811", name: "Chi phí khác", normal: "no", kind: "pl" },
  { code: "821", name: "Chi phí thuế thu nhập doanh nghiệp", normal: "no", kind: "pl" },
  { code: "911", name: "Xác định kết quả kinh doanh", normal: "co", kind: "pl" },
];

export const GL_TEMPLATES: { id: string; label: string; lines: { account: string; side: "no" | "co" }[] }[] = [
  { id: "thu-mat", label: "Thu tiền mặt", lines: [{ account: "111", side: "no" }, { account: "131", side: "co" }] },
  { id: "chi-mat", label: "Chi tiền mặt", lines: [{ account: "642", side: "no" }, { account: "111", side: "co" }] },
  { id: "thu-nh", label: "Thu ngân hàng", lines: [{ account: "112", side: "no" }, { account: "131", side: "co" }] },
  { id: "chi-nh", label: "Chi ngân hàng", lines: [{ account: "331", side: "no" }, { account: "112", side: "co" }] },
  { id: "mua-vat-tu", label: "Mua vật tư", lines: [{ account: "152", side: "no" }, { account: "133", side: "no" }, { account: "331", side: "co" }] },
  { id: "xuat-kho", label: "Xuất kho công trình", lines: [{ account: "154", side: "no" }, { account: "152", side: "co" }] },
  { id: "gia-von", label: "Giá vốn xây lắp", lines: [{ account: "632", side: "no" }, { account: "154", side: "co" }] },
  { id: "doanh-thu", label: "Doanh thu xây lắp", lines: [{ account: "131", side: "no" }, { account: "511", side: "co" }, { account: "333", side: "co" }] },
  { id: "tam-ung", label: "Tạm ứng", lines: [{ account: "141", side: "no" }, { account: "111", side: "co" }] },
  { id: "luong", label: "Lương", lines: [{ account: "642", side: "no" }, { account: "334", side: "co" }] },
  { id: "khau-hao", label: "Khấu hao", lines: [{ account: "642", side: "no" }, { account: "214", side: "co" }] },
];

export const JOB_ACCOUNTS = new Set(["154", "511", "632"]);

export type GlLineInput = { account: string; partner?: string; project?: string; debit: number; credit: number };

export type BookLine = {
  journalId: string;
  code: string;
  date: string;
  description: string;
  sourceNo: string;
  imageUrl: string;
  account: string;
  partner: string;
  project: string;
  debit: number;
  credit: number;
};

export type TrialRow = {
  code: string;
  name: string;
  kind: "bs" | "pl";
  openDebit: number;
  openCredit: number;
  periodDebit: number;
  periodCredit: number;
  closeDebit: number;
  closeCredit: number;
};

export type DebtRow = {
  account: string;
  partner: string;
  openDebit: number;
  openCredit: number;
  periodDebit: number;
  periodCredit: number;
  closeDebit: number;
  closeCredit: number;
};

const accountByCode = new Map(GL_ACCOUNTS.map((account) => [account.code, account]));

export function glMoney(value: unknown) {
  const text = String(value ?? "").trim().replace(/\s/g, "");
  if (!text) return 0;
  if (text.includes(",")) {
    const normal = text.includes(".") ? text.replace(/\./g, "").replace(",", ".") : text.replace(",", ".");
    const amount = Number(normal);
    if (!Number.isFinite(amount)) return Number.NaN;
    return Math.round(amount);
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(text)) return Number(text.replace(/\./g, ""));
  const amount = Number(text);
  if (!Number.isFinite(amount)) return Number.NaN;
  return Math.round(amount);
}

export function assertJournal(lines: GlLineInput[]) {
  if (lines.length < 2) throw new Error("Một bút toán cần ít nhất hai dòng.");
  let debit = 0;
  let credit = 0;
  for (const line of lines) {
    const account = accountByCode.get(line.account);
    if (!account) throw new Error(`Không có tài khoản ${line.account}.`);
    if (!Number.isInteger(line.debit) || !Number.isInteger(line.credit) || line.debit < 0 || line.credit < 0) {
      throw new Error("Mỗi dòng ghi bằng số nguyên đồng, không âm.");
    }
    if ((line.debit > 0 && line.credit > 0) || (line.debit === 0 && line.credit === 0)) {
      throw new Error("Mỗi dòng chỉ ghi một bên Nợ hoặc Có.");
    }
    if (account.debt && !String(line.partner || "").trim()) {
      throw new Error(`Tài khoản ${line.account} cần tên đối tượng công nợ.`);
    }
    if (JOB_ACCOUNTS.has(line.account) && !String(line.project || "").trim()) {
      throw new Error(`Tài khoản ${line.account} phải ghi mã công trình.`);
    }
    debit += line.debit;
    credit += line.credit;
  }
  if (debit !== credit || debit <= 0) throw new Error("Tổng Nợ phải bằng tổng Có và lớn hơn 0.");
}

function netSide(debit: number, credit: number) {
  const net = debit - credit;
  if (net > 0) return { debit: net, credit: 0 };
  if (net < 0) return { debit: 0, credit: -net };
  return { debit: 0, credit: 0 };
}

export function trialBalance(lines: Pick<BookLine, "date" | "account" | "debit" | "credit">[], from: string, to: string): TrialRow[] {
  const buckets = new Map<string, { openDebit: number; openCredit: number; periodDebit: number; periodCredit: number }>();
  for (const line of lines) {
    if (line.date > to) continue;
    const bucket = buckets.get(line.account) || { openDebit: 0, openCredit: 0, periodDebit: 0, periodCredit: 0 };
    if (line.date < from) {
      bucket.openDebit += line.debit;
      bucket.openCredit += line.credit;
    } else {
      bucket.periodDebit += line.debit;
      bucket.periodCredit += line.credit;
    }
    buckets.set(line.account, bucket);
  }
  return [...buckets.entries()].map(([code, bucket]) => {
    const account = accountByCode.get(code);
    const open = netSide(bucket.openDebit, bucket.openCredit);
    const close = netSide(bucket.openDebit + bucket.periodDebit, bucket.openCredit + bucket.periodCredit);
    return {
      code,
      name: account?.name || code,
      kind: account?.kind || "bs",
      openDebit: open.debit,
      openCredit: open.credit,
      periodDebit: bucket.periodDebit,
      periodCredit: bucket.periodCredit,
      closeDebit: close.debit,
      closeCredit: close.credit,
    };
  }).filter((row) => row.openDebit || row.openCredit || row.periodDebit || row.periodCredit)
    .sort((a, b) => a.code.localeCompare(b.code));
}

export function withContra(lines: BookLine[]) {
  const groups = new Map<string, BookLine[]>();
  for (const line of lines) {
    const list = groups.get(line.journalId) || [];
    list.push(line);
    groups.set(line.journalId, list);
  }
  return lines.map((line) => {
    const mates = (groups.get(line.journalId) || []).filter((mate) => mate !== line && ((line.debit > 0 && mate.credit > 0) || (line.credit > 0 && mate.debit > 0)));
    return { ...line, contra: [...new Set(mates.map((mate) => mate.account))].join(", ") };
  });
}

export function debtBalances(lines: Pick<BookLine, "date" | "account" | "partner" | "debit" | "credit">[], from: string, to: string): DebtRow[] {
  const debt = new Set(GL_ACCOUNTS.filter((account) => account.debt).map((account) => account.code));
  const buckets = new Map<string, { account: string; partner: string; openDebit: number; openCredit: number; periodDebit: number; periodCredit: number }>();
  for (const line of lines) {
    if (!debt.has(line.account) || line.date > to) continue;
    const key = `${line.account}:${line.partner}`;
    const bucket = buckets.get(key) || { account: line.account, partner: line.partner, openDebit: 0, openCredit: 0, periodDebit: 0, periodCredit: 0 };
    if (line.date < from) {
      bucket.openDebit += line.debit;
      bucket.openCredit += line.credit;
    } else {
      bucket.periodDebit += line.debit;
      bucket.periodCredit += line.credit;
    }
    buckets.set(key, bucket);
  }
  return [...buckets.values()].map((bucket) => {
    const open = netSide(bucket.openDebit, bucket.openCredit);
    const close = netSide(bucket.openDebit + bucket.periodDebit, bucket.openCredit + bucket.periodCredit);
    return {
      account: bucket.account,
      partner: bucket.partner,
      openDebit: open.debit,
      openCredit: open.credit,
      periodDebit: bucket.periodDebit,
      periodCredit: bucket.periodCredit,
      closeDebit: close.debit,
      closeCredit: close.credit,
    };
  }).filter((row) => row.openDebit || row.openCredit || row.periodDebit || row.periodCredit || row.closeDebit || row.closeCredit)
    .sort((a, b) => a.account.localeCompare(b.account) || a.partner.localeCompare(b.partner));
}

function netsByProject(lines: Pick<BookLine, "date" | "account" | "project" | "debit" | "credit">[], account: string, to: string) {
  const buckets = new Map<string, { debit: number; credit: number }>();
  for (const line of lines) {
    if (line.account !== account || line.date > to) continue;
    const key = line.project.trim();
    const bucket = buckets.get(key) || { debit: 0, credit: 0 };
    bucket.debit += line.debit;
    bucket.credit += line.credit;
    buckets.set(key, bucket);
  }
  return [...buckets.entries()].map(([project, bucket]) => ({ project, ...netSide(bucket.debit, bucket.credit) })).filter((row) => row.debit || row.credit);
}

function share(amount: number, parts: { project: string; weight: number }[]) {
  const weight = parts.reduce((sum, part) => sum + part.weight, 0);
  if (!amount || !weight) return [];
  let left = amount;
  return parts.map((part, index) => {
    const value = index === parts.length - 1 ? left : Math.round(amount * part.weight / weight);
    left -= value;
    return { project: part.project, amount: value };
  }).filter((part) => part.amount > 0);
}

export function proposeClose(rows: TrialRow[], lines: Pick<BookLine, "date" | "account" | "project" | "debit" | "credit">[] = [], to = "9999-12-31"): GlLineInput[] {
  const proposed: GlLineInput[] = [];
  const reduction = rows.find((row) => row.code === "521");
  const reductionDebit = reduction?.closeDebit || 0;
  const reductionCredit = reduction?.closeCredit || 0;
  const revenue = netsByProject(lines, "511", to);
  const discounts = share(reductionDebit, revenue.filter((row) => row.credit).map((row) => ({ project: row.project, weight: row.credit })));
  const additions = share(reductionCredit, revenue.filter((row) => row.credit).map((row) => ({ project: row.project, weight: row.credit })));
  if (reductionDebit > 0) {
    if (!discounts.length) proposed.push({ account: "511", debit: reductionDebit, credit: 0 });
    for (const part of discounts) proposed.push({ account: "511", project: part.project, debit: part.amount, credit: 0 });
    proposed.push({ account: "521", debit: 0, credit: reductionDebit });
  }
  if (reductionCredit > 0) {
    proposed.push({ account: "521", debit: reductionCredit, credit: 0 });
    if (!additions.length) proposed.push({ account: "511", debit: 0, credit: reductionCredit });
    for (const part of additions) proposed.push({ account: "511", project: part.project, debit: 0, credit: part.amount });
  }
  let debit911 = 0;
  let credit911 = 0;
  for (const row of rows) {
    if (row.kind !== "pl" || row.code === "911" || row.code === "521" || row.code === "511" || row.code === "632") continue;
    if (row.closeCredit > 0) {
      proposed.push({ account: row.code, debit: row.closeCredit, credit: 0 });
      proposed.push({ account: "911", debit: 0, credit: row.closeCredit });
      credit911 += row.closeCredit;
    }
    if (row.closeDebit > 0) {
      proposed.push({ account: "911", debit: row.closeDebit, credit: 0 });
      proposed.push({ account: row.code, debit: 0, credit: row.closeDebit });
      debit911 += row.closeDebit;
    }
  }
  for (const row of revenue) {
    const cut = discounts.find((part) => part.project === row.project)?.amount || 0;
    const add = additions.find((part) => part.project === row.project)?.amount || 0;
    let credit = row.credit + add;
    let debit = row.debit;
    if (credit >= cut) credit -= cut;
    else {
      debit += cut - credit;
      credit = 0;
    }
    if (credit > 0) {
      proposed.push({ account: "511", project: row.project, debit: credit, credit: 0 });
      proposed.push({ account: "911", debit: 0, credit });
      credit911 += credit;
    }
    if (debit > 0) {
      proposed.push({ account: "911", debit, credit: 0 });
      proposed.push({ account: "511", project: row.project, debit: 0, credit: debit });
      debit911 += debit;
    }
  }
  for (const row of netsByProject(lines, "632", to)) {
    if (row.debit > 0) {
      proposed.push({ account: "911", debit: row.debit, credit: 0 });
      proposed.push({ account: "632", project: row.project, debit: 0, credit: row.debit });
      debit911 += row.debit;
    }
    if (row.credit > 0) {
      proposed.push({ account: "632", project: row.project, debit: row.credit, credit: 0 });
      proposed.push({ account: "911", debit: 0, credit: row.credit });
      credit911 += row.credit;
    }
  }
  const result = rows.find((row) => row.code === "911");
  debit911 += result?.closeDebit || 0;
  credit911 += result?.closeCredit || 0;
  if (credit911 > debit911) {
    proposed.push({ account: "911", debit: credit911 - debit911, credit: 0 });
    proposed.push({ account: "421", debit: 0, credit: credit911 - debit911 });
  } else if (debit911 > credit911) {
    proposed.push({ account: "421", debit: debit911 - credit911, credit: 0 });
    proposed.push({ account: "911", debit: 0, credit: debit911 - credit911 });
  }
  return proposed;
}

function total(rows: TrialRow[], key: keyof TrialRow) {
  return rows.reduce((sum, row) => sum + Number(row[key]), 0);
}

export function bookChecks(rows: TrialRow[], debts: DebtRow[]) {
  const notes: { level: "ok" | "warn"; text: string }[] = [];
  const pairs: [keyof TrialRow, keyof TrialRow, string][] = [
    ["openDebit", "openCredit", "Số dư đầu kỳ"],
    ["periodDebit", "periodCredit", "Phát sinh trong kỳ"],
    ["closeDebit", "closeCredit", "Số dư cuối kỳ"],
  ];
  for (const [debit, credit, label] of pairs) {
    const left = total(rows, debit);
    const right = total(rows, credit);
    notes.push(left === right
      ? { level: "ok", text: `${label}: tổng Nợ bằng tổng Có (${left}).` }
      : { level: "warn", text: `${label} lệch ${left - right} đồng. Sổ cái chưa cân.` });
  }
  for (const account of GL_ACCOUNTS.filter((item) => item.debt)) {
    const book = rows.find((row) => row.code === account.code);
    const detail = debts.filter((row) => row.account === account.code);
    const bookNet = (book?.closeDebit || 0) - (book?.closeCredit || 0);
    const detailNet = detail.reduce((sum, row) => sum + row.closeDebit - row.closeCredit, 0);
    if (bookNet !== detailNet) {
      notes.push({ level: "warn", text: `Sổ chi tiết ${account.code} lệch sổ cái ${bookNet - detailNet} đồng.` });
    }
  }
  const openResult = rows.filter((row) => row.kind === "pl" && row.code !== "911" && (row.closeDebit || row.closeCredit));
  if (openResult.length) {
    notes.push({ level: "warn", text: `Còn số dư doanh thu hoặc chi phí trên ${openResult.map((row) => row.code).join(", ")}. Cần kết chuyển.` });
  }
  const result = rows.find((row) => row.code === "911");
  if (result && (result.closeDebit || result.closeCredit)) {
    notes.push({ level: "warn", text: "TK 911 còn số dư. Sau khi kết chuyển lãi hoặc lỗ, tài khoản này phải hết số dư." });
  }
  if (!notes.some((note) => note.level === "warn")) {
    notes.push({
      level: "ok",
      text: rows.some((row) => row.kind === "pl")
        ? "Doanh thu và chi phí đã kết chuyển. TK 911 không còn số dư."
        : "Chưa có phát sinh doanh thu hoặc chi phí trong kỳ.",
    });
  }
  return notes;
}

export function vatSplit(mode: "net" | "gross", amount: number, rate: number) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error("Nhập số tiền nguyên đồng, lớn hơn 0.");
  if (![0, 5, 8, 10].includes(rate)) throw new Error("Thuế suất chỉ gồm 0%, 5%, 8% hoặc 10%.");
  if (mode === "net" || rate === 0) {
    const vat = Math.round(amount * rate / 100);
    return { net: amount, vat, gross: amount + vat };
  }
  const vat = Math.round(amount * rate / (100 + rate));
  return { net: amount - vat, vat, gross: amount };
}

export function vatLines(input: { kind: "mua" | "ban"; baseAccount: string; mode: "net" | "gross"; amount: number; rate: number; partner: string; project: string }): GlLineInput[] {
  const split = vatSplit(input.mode, input.amount, input.rate);
  if (input.kind === "mua") {
    const lines: GlLineInput[] = [{ account: input.baseAccount, project: input.project, debit: split.net, credit: 0 }];
    if (split.vat) lines.push({ account: "133", debit: split.vat, credit: 0 });
    lines.push({ account: "331", partner: input.partner, debit: 0, credit: split.gross });
    return lines;
  }
  const lines: GlLineInput[] = [{ account: "131", partner: input.partner, project: input.project, debit: split.gross, credit: 0 }];
  if (split.vat) lines.push({ account: "333", debit: 0, credit: split.vat });
  lines.push({ account: "511", project: input.project, debit: 0, credit: split.net });
  return lines;
}

export type JobRow = { project: string; revenue: number; cogs: number; gross: number; wip: number; charged: number };

export function jobResults(lines: (Pick<BookLine, "date" | "project" | "account" | "debit" | "credit"> & { journalId?: string })[], from: string, to: string): JobRow[] {
  const closed = new Set(lines.filter((line) => line.account === "911" && line.journalId).map((line) => line.journalId));
  const buckets = new Map<string, { revenue: number; cogs: number; wipDebit: number; wipCredit: number; charged: number }>();
  for (const line of lines) {
    const project = line.project.trim();
    if (!project || line.date > to) continue;
    if (line.journalId && closed.has(line.journalId) && (line.account === "511" || line.account === "632")) continue;
    const bucket = buckets.get(project) || { revenue: 0, cogs: 0, wipDebit: 0, wipCredit: 0, charged: 0 };
    if (line.account === "154") {
      bucket.wipDebit += line.debit;
      bucket.wipCredit += line.credit;
      if (line.date >= from) bucket.charged += line.debit;
    }
    if (line.date >= from && line.account === "511") bucket.revenue += line.credit - line.debit;
    if (line.date >= from && line.account === "632") bucket.cogs += line.debit - line.credit;
    buckets.set(project, bucket);
  }
  return [...buckets.entries()].map(([project, bucket]) => ({
    project,
    revenue: bucket.revenue,
    cogs: bucket.cogs,
    gross: bucket.revenue - bucket.cogs,
    wip: bucket.wipDebit - bucket.wipCredit,
    charged: bucket.charged,
  })).filter((row) => row.revenue || row.cogs || row.wip || row.charged).sort((a, b) => a.project.localeCompare(b.project));
}

export type IncomeRow = { label: string; amount: number };

export function incomeStatement(lines: Pick<BookLine, "journalId" | "date" | "account" | "debit" | "credit">[], from: string, to: string): IncomeRow[] {
  const closed = new Set(lines.filter((line) => line.account === "911").map((line) => line.journalId));
  const sum = (code: string, side: "no" | "co") => lines.reduce((total, line) => {
    if (line.account !== code || line.date < from || line.date > to || closed.has(line.journalId)) return total;
    return total + (side === "no" ? line.debit - line.credit : line.credit - line.debit);
  }, 0);
  const revenue = sum("511", "co") - sum("521", "no");
  const cogs = sum("632", "no");
  const gross = revenue - cogs;
  const financialIncome = sum("515", "co");
  const financialExpense = sum("635", "no");
  const selling = sum("641", "no");
  const admin = sum("642", "no");
  const operating = gross + financialIncome - financialExpense - selling - admin;
  const otherIncome = sum("711", "co");
  const otherExpense = sum("811", "no");
  return [
    { label: "Doanh thu thuần", amount: revenue },
    { label: "Giá vốn", amount: cogs },
    { label: "Lãi gộp", amount: gross },
    { label: "Chi phí bán hàng", amount: selling },
    { label: "Chi phí quản lý", amount: admin },
    { label: "Chi phí tài chính", amount: financialExpense },
    { label: "Doanh thu tài chính", amount: financialIncome },
    { label: "Thu nhập khác", amount: otherIncome },
    { label: "Chi phí khác", amount: otherExpense },
    { label: "Lãi trước thuế", amount: operating + otherIncome - otherExpense },
  ];
}

export type MoneyRow = { code: string; name: string; open: number; received: number; paid: number; close: number };
export type DebtLine = { partner: string; open: number; increase: number; decrease: number; close: number };

export function moneyRows(rows: TrialRow[]): MoneyRow[] {
  return ["111", "112"].flatMap((code) => {
    const row = rows.find((item) => item.code === code);
    if (!row) return [];
    return [{
      code,
      name: row.name,
      open: row.openDebit - row.openCredit,
      received: row.periodDebit,
      paid: row.periodCredit,
      close: row.closeDebit - row.closeCredit,
    }];
  });
}

export function vatPosition(rows: TrialRow[]) {
  const input = rows.find((row) => row.code === "133");
  const output = rows.find((row) => row.code === "333");
  const deductible = (input?.periodDebit || 0) - (input?.periodCredit || 0);
  const collected = (output?.periodCredit || 0) - (output?.periodDebit || 0);
  return { deductible, collected, payable: collected - deductible };
}

const DEBIT_DEBT = new Set(["131", "136", "138", "141"]);

export function debtStatement(rows: DebtRow[], account: string): DebtLine[] {
  const debitSide = DEBIT_DEBT.has(account);
  return rows.filter((row) => row.account === account).map((row) => ({
    partner: row.partner,
    open: debitSide ? row.openDebit - row.openCredit : row.openCredit - row.openDebit,
    increase: debitSide ? row.periodDebit : row.periodCredit,
    decrease: debitSide ? row.periodCredit : row.periodDebit,
    close: debitSide ? row.closeDebit - row.closeCredit : row.closeCredit - row.closeDebit,
  })).filter((row) => row.open || row.increase || row.decrease || row.close);
}

export function jobNote(job: JobRow) {
  if (job.gross < 0) return "Lỗ gộp trong kỳ.";
  if (job.wip > 0 && job.revenue <= 0) return "Đang có chi phí dở dang, chưa ghi doanh thu.";
  if (job.revenue > 0 && job.cogs <= 0 && job.wip > 0) return "Đã có doanh thu, giá vốn còn nằm ở chi phí dở dang.";
  if (job.revenue > 0 && job.gross === 0) return "Hòa vốn gộp.";
  return "";
}
