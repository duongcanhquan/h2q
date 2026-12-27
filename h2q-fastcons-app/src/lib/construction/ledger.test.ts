import assert from "node:assert/strict";
import { test } from "node:test";
import { assertJournal, bookChecks, debtBalances, debtStatement, glMoney, incomeStatement, jobNote, jobResults, moneyRows, proposeClose, trialBalance, vatLines, vatPosition, vatSplit, withContra, type BookLine } from "./ledger.ts";

const line = (partial: Partial<BookLine>): BookLine => ({
  journalId: "j",
  code: "NK-00001",
  date: "2026-12-01",
  description: "",
  sourceNo: "",
  imageUrl: "",
  account: "111",
  partner: "",
  project: "",
  debit: 0,
  credit: 0,
  ...partial,
});

test("tiền sổ cái đọc dấu chấm nghìn kiểu Việt Nam", () => {
  assert.equal(glMoney("1.500"), 1500);
  assert.equal(glMoney("26.000.000"), 26000000);
  assert.equal(glMoney("1.500,4"), 1500);
  assert.equal(glMoney(""), 0);
  assert.equal(Number.isFinite(glMoney("abc")), false);
});

test("bút toán cân và tiền làm tròn đồng", () => {
  assert.equal(glMoney("1.500,4"), 1500);
  assert.doesNotThrow(() => assertJournal([
    { account: "111", debit: 1000, credit: 0 },
    { account: "131", partner: "Khách A", debit: 0, credit: 1000 },
  ]));
  assert.throws(() => assertJournal([
    { account: "111", debit: 1000, credit: 0 },
    { account: "131", partner: "Khách A", debit: 0, credit: 900 },
  ]), /Tổng Nợ/);
  assert.throws(() => assertJournal([
    { account: "141", debit: 1000, credit: 0 },
    { account: "111", debit: 0, credit: 1000 },
  ]), /công nợ/);
});

test("bảng cân đối tách đầu kỳ, phát sinh và cuối kỳ", () => {
  const rows = trialBalance([
    line({ date: "2026-11-30", account: "111", debit: 500 }),
    line({ date: "2026-11-30", journalId: "a", account: "131", partner: "A", credit: 500 }),
    line({ date: "2026-12-02", journalId: "b", account: "111", debit: 200 }),
    line({ date: "2026-12-02", journalId: "b", account: "511", credit: 200 }),
  ], "2026-12-01", "2026-12-31");
  const cash = rows.find((row) => row.code === "111");
  assert.equal(cash?.openDebit, 500);
  assert.equal(cash?.periodDebit, 200);
  assert.equal(cash?.closeDebit, 700);
  assert.equal(rows.reduce((sum, row) => sum + row.periodDebit, 0), rows.reduce((sum, row) => sum + row.periodCredit, 0));
});

test("kết chuyển lãi đưa 911 về không và sang 421", () => {
  const books = [
    line({ account: "131", partner: "A", debit: 1000 }),
    line({ journalId: "a", account: "511", project: "CT-01", credit: 1000 }),
    line({ journalId: "b", account: "642", debit: 400 }),
    line({ journalId: "b", account: "111", credit: 400 }),
    line({ journalId: "c", account: "521", debit: 100 }),
    line({ journalId: "c", account: "111", credit: 100 }),
  ];
  const rows = trialBalance(books, "2026-12-01", "2026-12-31");
  const closing = proposeClose(rows, books, "2026-12-31");
  assert.doesNotThrow(() => assertJournal(closing));
  const profit = closing.find((item) => item.account === "421");
  assert.equal(profit?.credit, 500);
  assert.equal(closing.find((item) => item.account === "511" && item.debit === 900)?.project, "CT-01");
  const after = trialBalance([
    ...books,
    ...closing.map((item) => line({ journalId: "close", account: item.account, partner: item.partner, project: item.project, debit: item.debit, credit: item.credit, date: "2026-12-31" })),
  ], "2026-12-01", "2026-12-31");
  assert.equal(after.find((row) => row.code === "911")?.closeCredit || 0, 0);
  assert.equal(after.find((row) => row.code === "911")?.closeDebit || 0, 0);
  assert.equal(after.find((row) => row.code === "421")?.closeCredit, 500);
  assert.equal(bookChecks(after, debtBalances([
    line({ account: "131", partner: "A", debit: 1000 }),
  ], "2026-12-01", "2026-12-31")).some((note) => note.text.includes("911 còn số dư")), false);
});

test("công nợ giữ đối tác phát sinh trong kỳ dù cuối kỳ bằng không", () => {
  const rows = debtBalances([
    line({ account: "131", partner: "A", debit: 100, date: "2026-12-05" }),
    line({ account: "131", partner: "A", credit: 100, date: "2026-12-20" }),
  ], "2026-12-01", "2026-12-31");
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.periodDebit, 100);
  assert.equal(rows[0]?.periodCredit, 100);
});

test("thuế và lãi từng công trình", () => {
  assert.deepEqual(vatSplit("net", 1_000_000, 10), { net: 1_000_000, vat: 100_000, gross: 1_100_000 });
  assert.deepEqual(vatSplit("gross", 1_080_000, 8), { net: 1_000_000, vat: 80_000, gross: 1_080_000 });
  const sale = vatLines({ kind: "ban", baseAccount: "511", mode: "net", amount: 1_000_000, rate: 10, partner: "Chủ đầu tư", project: "CT-01" });
  assert.doesNotThrow(() => assertJournal(sale));
  assert.throws(() => assertJournal([
    { account: "154", project: "", debit: 500, credit: 0 },
    { account: "152", debit: 0, credit: 500 },
  ]), /công trình/);
  const jobs = jobResults([
    line({ account: "511", project: "CT-01", credit: 1_000_000 }),
    line({ journalId: "b", account: "632", project: "CT-01", debit: 400_000 }),
    line({ journalId: "b", account: "154", project: "CT-01", credit: 400_000 }),
    line({ journalId: "c", account: "154", project: "CT-01", debit: 700_000 }),
  ], "2026-12-01", "2026-12-31");
  assert.equal(jobs[0]?.gross, 600_000);
  assert.equal(jobs[0]?.wip, 300_000);
  const income = incomeStatement([
    line({ account: "511", credit: 1_000_000 }),
    line({ journalId: "close", account: "511", debit: 1_000_000 }),
    line({ journalId: "close", account: "911", credit: 1_000_000 }),
  ], "2026-12-01", "2026-12-31");
  assert.equal(income.find((row) => row.label === "Doanh thu thuần")?.amount, 1_000_000);
});

test("báo cáo kỳ đọc được tiền, thuế, công nợ và lời lỗ công trình", () => {
  const books = [
    line({ date: "2026-11-30", account: "131", partner: "Chủ A", debit: 200 }),
    line({ date: "2026-11-30", journalId: "old", account: "411", credit: 200 }),
    line({ account: "111", debit: 500 }),
    line({ journalId: "a", account: "131", partner: "Chủ A", credit: 500 }),
    line({ journalId: "b", account: "131", partner: "Chủ A", project: "CT-01", debit: 1_100 }),
    line({ journalId: "b", account: "511", project: "CT-01", credit: 1_000 }),
    line({ journalId: "b", account: "333", credit: 100 }),
    line({ journalId: "c", account: "154", project: "CT-02", debit: 300 }),
    line({ journalId: "c", account: "152", credit: 300 }),
  ];
  const rows = trialBalance(books, "2026-12-01", "2026-12-31");
  assert.equal(moneyRows(rows)[0]?.close, 500);
  assert.deepEqual(vatPosition(rows), { deductible: 0, collected: 100, payable: 100 });
  const debt = debtStatement(debtBalances(books, "2026-12-01", "2026-12-31"), "131");
  const customer = debt.find((item) => item.partner === "Chủ A");
  assert.equal(customer?.open, 200);
  assert.equal(customer?.close, 800);
  const stuck = jobResults(books, "2026-12-01", "2026-12-31").find((job) => job.project === "CT-02");
  assert.match(jobNote(stuck!), /chưa ghi doanh thu/);
});

test("sổ cái ghi tài khoản đối ứng", () => {
  const [first] = withContra([
    line({ account: "111", debit: 1000 }),
    line({ account: "131", partner: "A", credit: 1000 }),
  ]);
  assert.equal(first?.contra, "131");
});
