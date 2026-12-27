export const PERSON_PAPER_KINDS = ["cccd", "the_atvsld", "kham_suc_khoe", "bao_hiem_tai_nan", "giay_vao_cong"] as const;
export const MACHINE_PAPER_KINDS = ["bang_lai_may", "kiem_dinh", "dang_ky_xe", "giay_vao_cong"] as const;
export const PROJECT_PAPER_KINDS = ["noi_quy_nha_may", "danh_sach_vao_cong", "giay_vao_cong"] as const;
export const TRACKED_PERSON_KINDS = ["cccd", "the_atvsld", "kham_suc_khoe", "bao_hiem_tai_nan"] as const;
export const TRACKED_MACHINE_KINDS = ["kiem_dinh", "dang_ky_xe"] as const;

export type PersonPaperKind = (typeof PERSON_PAPER_KINDS)[number];
export type MachinePaperKind = (typeof MACHINE_PAPER_KINDS)[number];
export type ProjectPaperKind = (typeof PROJECT_PAPER_KINDS)[number];
export type PaperStatus = "thieu" | "sap_het" | "het_han" | "du";

const LABELS: Record<string, string> = {
  cccd: "CCCD",
  the_atvsld: "Thẻ ATVSLĐ",
  kham_suc_khoe: "Khám sức khỏe",
  bao_hiem_tai_nan: "Bảo hiểm tai nạn",
  giay_vao_cong: "Giấy vào cổng",
  bang_lai_may: "Bằng lái máy",
  kiem_dinh: "Kiểm định",
  dang_ky_xe: "Đăng ký xe",
  noi_quy_nha_may: "Nội quy nhà máy",
  danh_sach_vao_cong: "Danh sách vào cổng",
};

export function paperKindLabel(kind: string): string {
  return LABELS[kind] || kind;
}

export function inferPaperKind(kind: string | null | undefined, title: string | null | undefined): string {
  const known = String(kind || "").trim();
  if (known) return known;
  const text = String(title || "").toLocaleLowerCase("vi");
  if (!text) return "";
  if (text.includes("cccd") || text.includes("căn cước")) return "cccd";
  if (text.includes("khám")) return "kham_suc_khoe";
  if (text.includes("bảo hiểm")) return "bao_hiem_tai_nan";
  if (text.includes("atvs") || text.includes("an toàn") || text.includes("thẻ at")) return "the_atvsld";
  if (text.includes("vào cổng")) return "giay_vao_cong";
  if (text.includes("kiểm định")) return "kiem_dinh";
  if (text.includes("đăng ký")) return "dang_ky_xe";
  if (text.includes("bằng lái")) return "bang_lai_may";
  if (text.includes("nội quy")) return "noi_quy_nha_may";
  if (text.includes("danh sách")) return "danh_sach_vao_cong";
  return "";
}

export function pickPaperForKind<T extends { kind?: string | null; title?: string | null; issued_on?: string | null; issuedOn?: string | null; expires_on?: string | null; expiresOn?: string | null }>(
  rows: T[],
  kind: string,
): T | null {
  const matched = rows.filter((row) => inferPaperKind(row.kind, row.title) === kind);
  if (!matched.length) return null;
  return [...matched].sort((a, b) => {
    const issued = String(b.issued_on || b.issuedOn || "").localeCompare(String(a.issued_on || a.issuedOn || ""));
    if (issued) return issued;
    return String(b.expires_on || b.expiresOn || "").localeCompare(String(a.expires_on || a.expiresOn || ""));
  })[0] || null;
}

export function keepPaperFile(next: string | null | undefined, current: string | null | undefined) {
  const incoming = String(next || "").trim();
  if (incoming) return incoming;
  return String(current || "").trim() || null;
}

export function isPersonPaperKind(value: string): value is PersonPaperKind {
  return (PERSON_PAPER_KINDS as readonly string[]).includes(value);
}

export function isMachinePaperKind(value: string): value is MachinePaperKind {
  return (MACHINE_PAPER_KINDS as readonly string[]).includes(value);
}

export function isProjectPaperKind(value: string): value is ProjectPaperKind {
  return (PROJECT_PAPER_KINDS as readonly string[]).includes(value);
}

function daySpan(from: string, to: string) {
  const start = Date.parse(`${from.slice(0, 10)}T00:00:00Z`);
  const end = Date.parse(`${to.slice(0, 10)}T00:00:00Z`);
  return Math.round((end - start) / 86400000);
}

export function paperStatusLabel(status: string): string {
  if (status === "sap_het") return "Sắp hết hạn";
  if (status === "het_han") return "Hết hạn";
  if (status === "du") return "Đủ";
  return "Thiếu";
}

export function trackCounts(rows: { tracks: { status: string }[] }[]) {
  const counts = { thieu: 0, sap_het: 0, het_han: 0, du: 0 };
  for (const row of rows) {
    for (const track of row.tracks) {
      if (track.status === "sap_het" || track.status === "het_han" || track.status === "du") counts[track.status] += 1;
      else counts.thieu += 1;
    }
  }
  return counts;
}

export function paperStatus(
  paper: { number?: string | null; fileUrl?: string | null; expiresOn?: string | null } | null,
  today: string,
): PaperStatus {
  if (!paper) return "thieu";
  const expires = String(paper.expiresOn || "").slice(0, 10);
  if (expires) {
    const left = daySpan(today, expires);
    if (left < 0) return "het_han";
    if (!paper.fileUrl) return "thieu";
    if (left <= 30) return "sap_het";
    return "du";
  }
  if (!paper.fileUrl && !paper.number) return "thieu";
  return "du";
}

function holds(role: string, duties: readonly string[], duty: string) {
  return role === "superadmin" || duties.includes(duty);
}

export function canEditPersonPapers(role: string, duties: readonly string[]) {
  return holds(role, duties, "nhan_su") || holds(role, duties, "an_toan");
}

export function canEditGate(role: string, duties: readonly string[]) {
  return holds(role, duties, "an_toan");
}

export function canSeePapers(role: string, duties: readonly string[]) {
  return holds(role, duties, "an_toan") || holds(role, duties, "nhan_su") || holds(role, duties, "quan_ly");
}

export function canSeePayrollSafety(role: string, duties: readonly string[]) {
  return holds(role, duties, "nhan_su") || holds(role, duties, "an_toan");
}

export function fillMissingIds(have: readonly string[], add: readonly string[]) {
  const seen = new Set(have);
  return add.filter((id) => id && !seen.has(id));
}

export function papersProjectCode(asked: string, projects: { code: string }[]) {
  const code = asked.trim();
  if (code) return code;
  return projects[0]?.code || "";
}

export function presentWorkerIds(rows: { workerId: string; status: string }[]) {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const row of rows) {
    if (row.status === "Vắng" || !row.workerId || seen.has(row.workerId)) continue;
    seen.add(row.workerId);
    ids.push(row.workerId);
  }
  return ids;
}

export function dayTaskIds(diaryTaskIds: readonly string[], openTaskIds: readonly string[]) {
  return diaryTaskIds.length ? [...diaryTaskIds] : [...openTaskIds];
}
