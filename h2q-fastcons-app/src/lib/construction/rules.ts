export type ScheduleMark = "chua_len_kh" | "dung_han" | "tre" | "xong";

export function scheduleMark(
  task: { plannedEnd: string | null; actualEnd: string | null },
  today: string,
): { mark: ScheduleMark; lateDays: number } {
  if (!task.plannedEnd) return { mark: "chua_len_kh", lateDays: 0 };
  if (task.actualEnd) {
    return { mark: "xong", lateDays: Math.max(0, calendarDaysAfter(task.actualEnd, task.plannedEnd)) };
  }
  if (calendarDaysAfter(today, task.plannedEnd) > 0) {
    return { mark: "tre", lateDays: calendarDaysAfter(today, task.plannedEnd) };
  }
  return { mark: "dung_han", lateDays: 0 };
}

export function withinAcceptanceWindow(requestedAt: Date, decidedAt: Date): boolean {
  return decidedAt.getTime() - requestedAt.getTime() <= 24 * 60 * 60 * 1000;
}

export function certificateTotals(
  amounts: number[],
  retentionPercent: number,
): { gross: number; retentionAmount: number; net: number } {
  if (!Number.isFinite(retentionPercent) || retentionPercent < 0 || retentionPercent > 100) {
    throw new Error("Tỷ lệ giữ lại từ 0 đến 100.");
  }
  const gross = amounts.reduce((sum, amount) => sum + amount, 0);
  const retentionAmount = gross > 0 ? Math.round((gross * retentionPercent) / 100) : 0;
  return { gross, retentionAmount, net: gross - retentionAmount };
}

export function canBillSlip(slip: {
  entryKind: "thuc_hien" | "nghiem_thu";
  certified: boolean;
  alreadyBilled: boolean;
}): boolean {
  return slip.entryKind === "nghiem_thu" && slip.certified && !slip.alreadyBilled;
}

export function canBillChange(status: string, alreadyBilled: boolean): boolean {
  return status === "Approved" && !alreadyBilled;
}

export function shouldWriteAcceptanceAct(input: {
  entryKind: string;
  certified: boolean;
  approvalStatus: string;
  awaitingNextLevel: boolean;
}): boolean {
  if (input.entryKind !== "nghiem_thu") return false;
  if (input.awaitingNextLevel) return false;
  return input.certified || input.approvalStatus === "Rejected";
}

export function isCalendarDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function sheetsLocked(status?: string | null, gate?: string | null) {
  const value = (status || "").toLowerCase();
  if (value.includes("prepar") || gate === "thuc_dia" || gate === "cho_valid") return false;
  return value === "open" || value.includes("hold") || value.includes("complet") || value.includes("progress");
}

export function sharedWorkNames(left: string[], right: string[]) {
  const key = (value: string) => value.trim().toLocaleLowerCase("vi").replace(/\s+/g, " ");
  const known = new Set(right.map(key).filter(Boolean));
  const seen = new Set<string>();
  const hits: string[] = [];
  for (const name of left) {
    const folded = key(name);
    if (!folded || seen.has(folded) || !known.has(folded)) continue;
    seen.add(folded);
    hits.push(name.trim());
  }
  return hits;
}

export function reportRange(kind: "day" | "week" | "month", day: string) {
  if (kind === "month" && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    const [year, month] = day.split("-").map(Number);
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const stamp = day.slice(0, 7);
    return { from: `${stamp}-01`, to: `${stamp}-${String(last).padStart(2, "0")}` };
  }
  if (kind === "week" && isCalendarDay(day)) {
    const utc = Date.parse(`${day}T00:00:00Z`);
    const weekday = new Date(utc).getUTCDay();
    const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
    const start = utc + mondayOffset * 86400000;
    const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
    return { from: iso(start), to: iso(start + 6 * 86400000) };
  }
  return { from: day, to: day };
}

export function todayInHoChiMinh(now = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
}

export function projectPhase(input: {
  status?: string | null;
  gate?: string | null;
  expectedStart?: string | null;
  today: string;
}): { code: string; label: string } {
  const status = (input.status || "Open").toLowerCase();
  if (status.includes("complet")) return { code: "xong", label: "Hoàn thành" };
  if (status.includes("hold")) return { code: "tam_dung", label: "Tạm dừng" };
  if (status.includes("cancel")) return { code: "huy", label: "Đã hủy" };
  const gate = input.gate || "da_valid";
  if (gate === "thuc_dia") return { code: "thuc_dia", label: "Đang thực địa" };
  if (gate === "cho_valid") return { code: "cho_valid", label: "Chờ xác nhận triển khai" };
  if (status.includes("prepar")) return { code: "chuan_bi", label: "Đang chuẩn bị" };
  const start = (input.expectedStart || "").slice(0, 10);
  if (start && start > input.today) return { code: "sap_bat_dau", label: "Sắp bắt đầu" };
  return { code: "dang_trien_khai", label: "Đang triển khai" };
}

export function projectShelfRank(phase?: string | null) {
  if (phase === "sap_bat_dau" || phase === "cho_valid" || phase === "chuan_bi" || phase === "thuc_dia") return 1;
  if (phase === "xong") return 2;
  return 0;
}

export function siteWorkOpen(status?: string | null, gate?: string | null) {
  const phase = projectPhase({ status, gate, expectedStart: null, today: "2099-01-01" });
  return phase.code === "dang_trien_khai" || phase.code === "sap_bat_dau" || phase.code === "tam_dung" || phase.code === "xong";
}

export function canSeeSiteWork(input: { role: string; duties: readonly string[]; status?: string | null; gate?: string | null }) {
  if (input.role === "superadmin" || input.duties.includes("quan_ly")) return true;
  return siteWorkOpen(input.status, input.gate);
}

export function canSeeRates(role: string, duties: readonly string[]) {
  return role === "superadmin" || duties.includes("bao_gia");
}

export function openProjectPlan(mode?: string | null) {
  if (mode === "thuc_dia") return { status: "Preparing" as const, gate: "thuc_dia" as const, addFieldEngineerAsMember: false };
  if (mode === "truc_tiep") return { status: "Preparing" as const, gate: "da_valid" as const, addFieldEngineerAsMember: false };
  return { status: "Open" as const, gate: "da_valid" as const, addFieldEngineerAsMember: true };
}

export function listedForDayWork(status?: string | null, gate?: string | null) {
  return siteWorkOpen(status, gate);
}

export function shownBoqMoney(showRates: boolean, rate: number, plannedAmount: number, actualAmount: number) {
  if (showRates) return { rate, planned_amount: plannedAmount, actual_amount: actualAmount };
  return { rate: 0, planned_amount: 0, actual_amount: 0 };
}

export function projectCounts(phase?: string | null) {
  return phase === "dang_trien_khai";
}

export function canStartRun(input: { start: string; end: string; heads: number }) {
  if (!isCalendarDay(input.start) || !isCalendarDay(input.end)) return "Cần ngày bắt đầu và ngày dự kiến kết thúc.";
  if (input.end < input.start) return "Ngày kết thúc không trước ngày bắt đầu.";
  if (input.heads < 1) return "Cần ít nhất một hạng mục trước khi chạy.";
  return "";
}

export function estimateWorkItems(lines: { code: string; description: string }[]) {
  return lines.filter((line) => {
    const local = (line.code || "").split("/").pop() || "";
    return Boolean(line.description.trim()) && local.includes(".");
  });
}

export function finishedTooOld(phase: string | null | undefined, end: string | null | undefined, today: string) {
  if (phase !== "xong") return false;
  const day = (end || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return false;
  const span = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`);
  return span / 86400000 > 30;
}

export function onHand(moves: { kind: string; status: string; qty: number }[]): number {
  return moves.reduce((sum, move) => {
    if (move.status !== "posted") return sum;
    if (move.kind === "nhap") return sum + move.qty;
    if (move.kind === "xuat" || move.kind === "chuyen") return sum - move.qty;
    return sum;
  }, 0);
}

export function retentionPercentFor(
  party: "chu_dau_tu" | "thau_phu",
  contractPercent: number | null,
  typedPercent: number,
): number {
  if (party === "chu_dau_tu") return typedPercent;
  if (contractPercent == null || !Number.isFinite(contractPercent)) {
    throw new Error("Hợp đồng thầu phụ chưa có tỷ lệ giữ lại.");
  }
  return contractPercent;
}

export function clockMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

export function shiftsOverlap(start: string, end: string, otherStart: string, otherEnd: string) {
  const a0 = clockMinutes(start);
  const a1 = clockMinutes(end);
  const b0 = clockMinutes(otherStart);
  const b1 = clockMinutes(otherEnd);
  if (a0 == null || a1 == null || b0 == null || b1 == null) return false;
  return a0 < b1 && b0 < a1;
}

export function workShift(start: string, end: string) {
  const arrived = clockMinutes(start);
  const left = clockMinutes(end);
  const gate = clockMinutes("07:30");
  if (arrived == null || left == null || gate == null) throw new Error("Giờ vào và giờ ra phải theo dạng 07:30.");
  if (left <= arrived) throw new Error("Giờ ra phải sau giờ vào.");
  const breakCut = Math.max(0, Math.min(left, 13 * 60 + 30) - Math.max(arrived, 12 * 60));
  const worked = left - arrived - breakCut;
  if (worked <= 0) throw new Error("Giờ ra phải sau giờ vào, đã trừ nghỉ trưa.");
  return {
    workedMinutes: worked,
    overtimeMinutes: Math.max(0, worked - 480),
    late: arrived > gate,
  };
}

export function presentToday(rows: { workDate: string; status: string }[], today: string): number {
  return rows.filter((row) => row.workDate === today && row.status === "Có mặt").length;
}

export function boqRowsFromSheet(rows: Record<string, unknown>[]): {
  code: string;
  description: string;
  unit: string | null;
  planned_qty: number;
  rate: number;
}[] {
  if (!rows.length) return [];
  const names = Object.keys(rows[0]).map((key) => key.trim().toLowerCase());
  if (!names.includes("code")) throw new Error("File thiếu cột code.");
  return rows
    .map((row) => {
      const cell = (name: string) => {
        const key = Object.keys(row).find((item) => item.trim().toLowerCase() === name);
        return key == null ? "" : row[key];
      };
      return {
        code: String(cell("code") ?? "").trim(),
        description: String(cell("description") ?? "").trim(),
        unit: String(cell("unit") ?? "").trim() || null,
        planned_qty: Number(cell("planned_qty")) || 0,
        rate: Number(cell("rate")) || 0,
      };
    })
    .filter((row) => row.code);
}

export function cashAmount(value: number): number {
  if (!Number.isFinite(value)) throw new Error("Số tiền không hợp lệ.");
  const amount = Math.round(value);
  if (amount <= 0) throw new Error("Số tiền phải lớn hơn 0.");
  return amount;
}

export function cashEntryKind(kind: string): "thu" | "chi" | "tam_ung" | "hoan_ung" {
  if (kind === "chi" || kind === "tam_ung" || kind === "hoan_ung") return kind;
  return "thu";
}

export function cashSigned(kind: string): number {
  if (kind === "thu" || kind === "hoan_ung") return 1;
  if (kind === "chi" || kind === "tam_ung") return -1;
  return 0;
}

export function cashBalance(opening: number, entries: { kind: string; amount: number }[]): number {
  return entries.reduce((sum, entry) => sum + cashSigned(entry.kind) * entry.amount, opening);
}

export function advanceOutstanding(entries: { kind: string; amount: number; counterparty: string }[], person: string): number {
  const name = person.trim();
  return entries.reduce((sum, entry) => {
    if (entry.counterparty.trim() !== name) return sum;
    if (entry.kind === "tam_ung") return sum + entry.amount;
    if (entry.kind === "hoan_ung") return sum - entry.amount;
    return sum;
  }, 0);
}

export function assertCashMovement(input: {
  kind: string;
  amount: number;
  counterparty: string;
  fundBalance: number;
  outstanding: number;
}): void {
  if (!input.counterparty.trim()) throw new Error("Nhập người nộp hoặc người nhận.");
  if (input.kind === "chi" || input.kind === "tam_ung") assertCashDisbursement(input.fundBalance, input.amount);
  if (input.kind === "hoan_ung" && input.amount > input.outstanding) throw new Error("Hoàn ứng vượt tạm ứng còn lại.");
}

export function assertCashDisbursement(balance: number, amount: number): void {
  if (amount > balance) throw new Error("Không đủ tiền trong quỹ.");
}

export function cashCode(kind: "thu" | "chi" | "tam_ung" | "hoan_ung", seq: number): string {
  const prefix = kind === "thu" ? "PT" : kind === "chi" ? "PC" : kind === "tam_ung" ? "TU" : "HU";
  return `${prefix}-${String(seq).padStart(5, "0")}`;
}

export function nextCashSeq(codes: string[], kind: "thu" | "chi" | "tam_ung" | "hoan_ung"): number {
  const prefix = cashCode(kind, 1).slice(0, 3);
  const numbers = codes
    .filter((code) => code.startsWith(prefix))
    .map((code) => Number(code.slice(prefix.length)))
    .filter((value) => Number.isInteger(value) && value > 0);
  return (numbers.length ? Math.max(...numbers) : 0) + 1;
}

export function letterYear(isoDate: string): number {
  return Number(isoDate.slice(0, 4));
}

export function nextLetterSeq(used: number[]): number {
  const numbers = used.filter((value) => Number.isInteger(value) && value > 0);
  return (numbers.length ? Math.max(...numbers) : 0) + 1;
}

export function acceptanceFields(input: {
  accepted: boolean;
  nextWorkAllowed: boolean;
  repairRequest: string;
  place: string;
}): { result: "chap_nhan" | "khong_chap_nhan"; nextWorkAllowed: boolean; repairRequest: string | null; conclusion: string; place: string } {
  const place = input.place.trim();
  if (!place) throw new Error("Nhập địa điểm nghiệm thu.");
  if (!input.accepted) {
    const reason = input.repairRequest.trim();
    if (!reason) throw new Error("Không chấp nhận thì phải ghi lý do.");
    return { result: "khong_chap_nhan", nextWorkAllowed: false, repairRequest: reason, conclusion: reason, place };
  }
  const repair = input.repairRequest.trim();
  return {
    result: "chap_nhan",
    nextWorkAllowed: input.nextWorkAllowed,
    repairRequest: repair || null,
    conclusion: repair ? "Chấp nhận nghiệm thu, phải sửa theo yêu cầu." : "Chấp nhận nghiệm thu",
    place,
  };
}

export function canBillWithAct(slip: {
  entryKind: "thuc_hien" | "nghiem_thu";
  certified: boolean;
  alreadyBilled: boolean;
  actResult: string | null;
}): boolean {
  return canBillSlip(slip) && slip.actResult === "chap_nhan";
}

export function paymentSettlement(input: { gross: number; retentionAmount: number; advanceRecovery: number }): number {
  if (!Number.isFinite(input.advanceRecovery) || input.advanceRecovery < 0) throw new Error("Thu hồi tạm ứng không âm.");
  const net = input.gross - input.retentionAmount - Math.round(input.advanceRecovery);
  if (net < 0) throw new Error("Các khoản trừ vượt thành tiền.");
  return net;
}

export function remainingAdvance(advanced: number, recovered: number): number {
  return Math.max(0, Math.round(advanced) - Math.round(recovered));
}

export function assertScheduleSave(
  task: { plannedStart: string | null; plannedEnd: string | null; actualStart: string | null; actualEnd: string | null; delayReason: string },
  today: string,
): void {
  if (task.plannedStart && task.plannedEnd && task.plannedEnd < task.plannedStart) {
    throw new Error("Ngày kết thúc không trước ngày bắt đầu.");
  }
  if (task.actualStart && task.actualEnd && task.actualEnd < task.actualStart) {
    throw new Error("Ngày làm xong không trước ngày bắt đầu làm.");
  }
  if (scheduleMark({ plannedEnd: task.plannedEnd, actualEnd: task.actualEnd }, today).mark === "tre" && !task.delayReason.trim()) {
    throw new Error("Hạng mục trễ phải ghi lý do.");
  }
}

export function letterIsOverdue(row: { direction: string; status: string; dueOn: string | null }, today: string): boolean {
  return row.direction === "den" && row.status !== "da_xong" && Boolean(row.dueOn) && (row.dueOn as string) < today;
}

export function assertLetterDue(arrivedOn: string, dueOn: string): void {
  if (dueOn && arrivedOn && dueOn < arrivedOn) throw new Error("Hạn xử lý không trước ngày đến.");
}

export function assertWorkOrderMove(
  from: string,
  to: string,
  facts: { lineValue: number; retentionPercent: number },
): void {
  if (from === "Draft" && to === "Active") {
    if (!(facts.lineValue > 0)) throw new Error("Hợp đồng chưa có khối lượng thì chưa kích hoạt.");
    if (!Number.isFinite(facts.retentionPercent) || facts.retentionPercent < 0 || facts.retentionPercent > 100) {
      throw new Error("Tỷ lệ giữ lại từ 0 đến 100.");
    }
    return;
  }
  if (from === "Active" && to === "Closed") return;
  throw new Error("Chỉ kích hoạt từ nháp, rồi kết thúc khi đang thực hiện.");
}

export function assertBoqMove(from: string, to: string, lineCount: number): void {
  if (from === "Draft" && to === "Submitted") {
    if (lineCount < 1) throw new Error("Dự toán chưa có đầu việc thì chưa trình.");
    return;
  }
  if (from === "Submitted" && to === "Approved") return;
  throw new Error("Chỉ trình từ nháp, rồi duyệt bản đã trình.");
}

export function assertQuoteMove(from: string, to: string, facts: { score: number | null; review: string }): void {
  if (from === "Draft" && to === "Sent") return;
  if (from === "Sent" && to === "Accepted") {
    if (facts.score == null || facts.score < 1 || facts.score > 5) throw new Error("Chọn báo giá phải chấm điểm từ 1 đến 5.");
    return;
  }
  if (from === "Sent" && to === "Rejected") {
    if (!facts.review.trim()) throw new Error("Loại báo giá phải ghi lý do.");
    return;
  }
  throw new Error("Báo giá đi từ nháp sang đã gửi, rồi mới chọn hoặc loại.");
}

export function assertChangeMove(from: string, to: string, facts: { reason: string; decisionNote: string }): void {
  if (from === "Draft" && to === "Submitted") {
    if (!facts.reason.trim()) throw new Error("Phát sinh phải có lý do trước khi trình.");
    return;
  }
  if (from === "Submitted" && to === "Approved") return;
  if (from === "Submitted" && to === "Rejected") {
    if (!facts.decisionNote.trim()) throw new Error("Từ chối phát sinh phải ghi lý do.");
    return;
  }
  throw new Error("Chỉ được trình từ nháp, rồi duyệt hoặc từ chối.");
}

export function parseQuantity(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : Number.NaN;
  const text = String(value ?? "").trim().replace(/\s/g, "");
  if (!text) return Number.NaN;
  const commas = text.split(",").length - 1;
  const dots = text.split(".").length - 1;
  let normal = text;
  if (commas > 0 && dots > 0) {
    const decimal = text.lastIndexOf(",") > text.lastIndexOf(".") ? "," : ".";
    const thousands = decimal === "," ? "." : ",";
    normal = text.split(thousands).join("").replace(decimal, ".");
  } else if (commas > 1) {
    normal = text.replace(/,/g, "");
  } else if (dots > 1) {
    normal = text.replace(/\./g, "");
  } else if (commas === 1) {
    normal = text.replace(",", ".");
  }
  const n = Number(normal);
  return Number.isFinite(n) ? n : Number.NaN;
}

export function quoteLineAmount(qty: number, rate: number): number {
  return Math.round(qty * rate);
}

export function canSeeQuote(role: string, quoteFlag: boolean): boolean {
  return role === "superadmin" || quoteFlag;
}

export function canSeeQuoteDuty(role: string, duties: readonly string[], quoteFlag = false): boolean {
  return canSeeRates(role, duties) || quoteFlag;
}

export function assertSurveyPhoto(note: string): void {
  if (!note.trim()) throw new Error("Mỗi ảnh phải có ghi chú.");
}

export function assertAreaName(name: string, existing: string[]): void {
  const next = name.trim().toLowerCase();
  if (!next) throw new Error("Nhập tên khu vực.");
  if (existing.some((item) => item.trim().toLowerCase() === next)) throw new Error("Khu vực này đã có trong gói.");
}

export function assertSurveySubmit(facts: { approach: string; areas: { name: string }[]; findings: { title: string; photoCount: number; areaName: string }[] }): void {
  if (!facts.approach.trim()) throw new Error("Chưa ghi cách thức triển khai.");
  if (!facts.areas.length) throw new Error("Chưa chia khu vực khảo sát.");
  if (!facts.findings.length) throw new Error("Chưa có vấn đề kiểm tra thực địa.");
  for (const area of facts.areas) {
    if (!facts.findings.some((finding) => finding.areaName.trim() === area.name.trim())) {
      throw new Error(`Khu vực ${area.name} chưa có vấn đề.`);
    }
  }
  for (const finding of facts.findings) {
    if (!finding.areaName.trim()) throw new Error("Mỗi vấn đề phải thuộc một khu vực.");
    if (!finding.title.trim()) throw new Error("Mỗi vấn đề phải có tên.");
    if (finding.photoCount < 1) throw new Error("Mỗi vấn đề phải có ít nhất một ảnh.");
  }
}

export function assertQuoteRejection(status: string, note: string): void {
  if (status !== "dang_bao_gia" && status !== "da_bao_gia") throw new Error("Chỉ dừng được khi đang báo giá hoặc đã chốt.");
  if (!note.trim()) throw new Error("Dừng hoặc hủy báo giá phải ghi lý do.");
}

export function quoteLinesFromFindings<T extends { findingId: string }>(
  findings: { id: string; title: string }[],
  existing: T[],
): (T | { findingId: string; code: string; description: string; unit: string; qty: number; rate: number })[] {
  const covered = new Set(existing.map((line) => line.findingId).filter(Boolean));
  const added = findings
    .filter((finding) => finding.title.trim() && !covered.has(finding.id))
    .map((finding) => ({
      findingId: finding.id,
      code: "",
      description: finding.title.trim(),
      unit: "",
      qty: 1,
      rate: 0,
    }));
  return [...existing, ...added];
}

export function assertSurveyForward(status: string): void {
  if (status !== "da_gui") throw new Error("Chỉ chuyển tiếp gói kỹ sư đã gửi.");
}

export function assertQuoteReady(lines: { description: string; qty: number; rate?: number; unit?: string }[], finish = false): void {
  if (!lines.length) throw new Error("Khung báo giá chưa có hạng mục.");
  for (const line of lines) {
    if (!line.description.trim()) throw new Error("Hạng mục báo giá phải có tên.");
    if (!Number.isFinite(Number(line.qty))) throw new Error("Khối lượng không hợp lệ.");
    if (!(Number(line.qty) > 0)) throw new Error("Khối lượng báo giá phải lớn hơn 0.");
    if (finish && !String(line.unit || "").trim()) throw new Error("Chốt báo giá thì mỗi hạng mục phải có đơn vị.");
    if (finish && !Number.isFinite(Number(line.rate))) throw new Error("Đơn giá không hợp lệ.");
    if (Number.isFinite(Number(line.rate)) && Number(line.rate) < 0) throw new Error("Đơn giá không âm.");
    if (finish && !(Number(line.rate) > 0)) throw new Error("Chốt báo giá thì mỗi hạng mục phải có đơn giá.");
  }
}

export function assertSurveyDeploy(status: string, projectCode: string, followerCount = 0): void {
  if (status !== "da_bao_gia") throw new Error("Chỉ triển khai khi đã chốt báo giá.");
  if (!projectCode.trim()) throw new Error("Nhập mã công trình khi triển khai.");
  if (followerCount < 1) throw new Error("Chọn ít nhất một người theo dõi công trình.");
}

export function letterLabel(direction: "den" | "di", seq: number, symbol: string): string {
  const mark = symbol.trim();
  if (direction === "di") return mark ? `${seq}/${mark}` : String(seq);
  return mark || String(seq);
}

function calendarDaysAfter(later: string, earlier: string): number {
  return Math.round((utcDay(later) - utcDay(earlier)) / 86_400_000);
}

function utcDay(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}
