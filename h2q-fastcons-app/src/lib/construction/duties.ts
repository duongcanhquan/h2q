export const DUTY_IDS = ["thi_cong", "kiem_soat", "quan_ly", "bao_gia", "ke_toan", "nhan_su"] as const;
export type Duty = (typeof DUTY_IDS)[number];

export const DUTY_GROUPS: { group: string; items: { id: Duty; label: string; detail: string }[] }[] = [
  {
    group: "Thi công",
    items: [{ id: "thi_cong", label: "Thi công hiện trường", detail: "Công trình được giao, khảo sát, nhật ký và phiếu khối lượng." }],
  },
  {
    group: "Kiểm soát",
    items: [{ id: "kiem_soat", label: "Kiểm soát và điều hành", detail: "Duyệt phiếu của công trình được giao, đội, thiết bị và nhân công." }],
  },
  {
    group: "Quản lý",
    items: [
      { id: "quan_ly", label: "Quản lý công trình", detail: "Sổ công trình, kho, văn thư, mở gói khảo sát và triển khai." },
      { id: "bao_gia", label: "Báo giá cho khách", detail: "Xem đơn giá và lập khung giá. Không mặc định theo ô quản lý." },
    ],
  },
  {
    group: "Kế toán",
    items: [{ id: "ke_toan", label: "Kế toán công trình", detail: "Thanh toán và sổ quỹ công trình. Quỹ văn phòng chỉ admin." }],
  },
  {
    group: "Nhân sự",
    items: [{ id: "nhan_su", label: "Nhân sự", detail: "Tạo tài khoản thường, phân công công trình và tích quyền. Không sửa admin, không tự tích cho mình." }],
  },
];

const ALL: Duty[] = [...DUTY_IDS];

export function isDuty(value: string): value is Duty {
  return (DUTY_IDS as readonly string[]).includes(value);
}

export function cleanDuties(value: unknown): Duty[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<Duty>();
  for (const item of value) {
    const id = String(item);
    if (isDuty(id)) seen.add(id);
  }
  return ALL.filter((id) => seen.has(id));
}

export function dutiesFromRole(role: string, canQuote: boolean): Duty[] {
  if (role === "admin") return [...ALL];
  const duties: Duty[] = ["thi_cong"];
  if (role === "approver") duties.push("quan_ly", "kiem_soat");
  if (canQuote) duties.push("bao_gia");
  return ALL.filter((id) => duties.includes(id));
}

export function allowsDuty(role: string, duties: readonly string[], duty: Duty): boolean {
  if (role === "admin") return true;
  return duties.includes(duty);
}

export function pathDuties(pathname: string): Duty[] | "admin" | null {
  if (pathname.startsWith("/audit")) return "admin";
  if (pathname.startsWith("/guide")) return null;
  if (pathname.startsWith("/users")) return ["nhan_su"];
  if (pathname.startsWith("/payments") || pathname.startsWith("/cash")) return ["ke_toan"];
  if (pathname.startsWith("/approvals") || pathname.startsWith("/control")) return ["kiem_soat"];
  if (pathname.startsWith("/surveys")) return ["thi_cong", "quan_ly", "bao_gia"];
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/project")) return ["thi_cong"];
  const office = ["/manage", "/estimate", "/schedule", "/cost", "/changes", "/contracts", "/packages", "/stock", "/supply", "/quotes", "/letters", "/archive", "/search"];
  if (office.some((href) => pathname === href || pathname.startsWith(`${href}/`))) return ["quan_ly"];
  return null;
}

export function canOpenPath(role: string, duties: readonly string[], pathname: string): boolean {
  const need = pathDuties(pathname);
  if (need == null) return true;
  if (need === "admin") return role === "admin";
  if (role === "admin") return true;
  return need.some((duty) => duties.includes(duty));
}
