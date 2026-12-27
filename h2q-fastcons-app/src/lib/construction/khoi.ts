export const KHOI_ORDER = ["quan_tri", "ky_thuat", "van_phong", "cong_nhan"] as const;

export type Khoi = (typeof KHOI_ORDER)[number];

export function isKhoi(value: string | null | undefined): value is Khoi {
  return value === "quan_tri" || value === "ky_thuat" || value === "van_phong" || value === "cong_nhan";
}

export function khoiLabel(value: string | null | undefined) {
  if (value === "quan_tri") return "Khối quản trị";
  if (value === "ky_thuat") return "Khối kỹ thuật";
  if (value === "van_phong") return "Khối văn phòng";
  if (value === "cong_nhan") return "Khối công nhân";
  return "Chưa chọn khối";
}

export function resolveKhoi(input: { khoi?: string | null; kind?: string | null; profileId?: string | null }) {
  if (isKhoi(input.khoi)) return input.khoi;
  if (input.kind === "nhan_cong" && !input.profileId) return "cong_nhan";
  return "";
}

export function isFixedPay(khoi: string | null | undefined) {
  return khoi === "quan_tri";
}

export function khoiTone(value: string | null | undefined) {
  if (value === "quan_tri") return "bg-[#9A3412] text-white";
  if (value === "ky_thuat") return "bg-[#1D4ED8] text-white";
  if (value === "van_phong") return "bg-[#0F766E] text-white";
  if (value === "cong_nhan") return "bg-[#334155] text-white";
  return "bg-[#B45309] text-white";
}

export function watchKindLabel(kind: string) {
  if (kind === "sql") return "SQL";
  if (kind === "pay") return "Lương";
  if (kind === "file") return "Hồ sơ";
  if (kind === "probation") return "Thử việc";
  if (kind === "birth") return "Sinh nhật";
  if (kind === "safety") return "Giấy tờ";
  return "Khác";
}

export function groupPeople<T extends { khoi?: string | null; kind?: string | null; profileId?: string | null; name?: string }>(people: T[]) {
  const buckets = new Map<string, T[]>([...KHOI_ORDER, ""].map((id) => [id, []]));
  for (const person of people) {
    const khoi = resolveKhoi(person);
    (buckets.get(khoi) || buckets.get("")!).push(person);
  }
  return [...KHOI_ORDER, ""].map((id) => ({
    id,
    label: khoiLabel(id),
    people: (buckets.get(id) || []).slice().sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "vi")),
  })).filter((group) => group.people.length > 0);
}
