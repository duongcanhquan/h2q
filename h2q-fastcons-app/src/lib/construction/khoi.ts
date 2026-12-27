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
