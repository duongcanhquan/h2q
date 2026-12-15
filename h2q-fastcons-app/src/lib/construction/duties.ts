export const DUTY_IDS = ["thi_cong", "kiem_soat", "quan_ly", "bao_gia", "ke_toan", "nhan_su"] as const;
export type Duty = (typeof DUTY_IDS)[number];

export const DUTY_GROUPS: { group: string; items: { id: Duty; label: string; detail: string; opens: string; closed: string }[] }[] = [
  {
    group: "Thi công",
    items: [{
      id: "thi_cong",
      label: "Thi công hiện trường",
      detail: "Làm việc trên công trình được phân công.",
      opens: "Công trình, nhật ký, phiếu khối lượng, chấm công, khảo sát khi được giao.",
      closed: "Không duyệt phiếu, không thấy đơn giá, không vào sổ quỹ.",
    }],
  },
  {
    group: "Kiểm soát",
    items: [{
      id: "kiem_soat",
      label: "Kiểm soát và điều hành",
      detail: "Duyệt và điều hành công trình mình được vào.",
      opens: "Xác nhận số khối lượng kỹ sư đã ghi, và xác nhận giờ công.",
      closed: "Không duyệt công trình chưa được phân công. Không thấy đơn giá.",
    }],
  },
  {
    group: "Quản lý",
    items: [
      {
        id: "quan_ly",
        label: "Quản lý công trình",
        detail: "Sổ văn phòng và quyết định gói khảo sát.",
        opens: "Sổ công trình, kho, văn thư, mở gói, chuyển báo giá, triển khai hoặc dừng gói.",
        closed: "Không tự thấy đơn giá nếu chưa tích báo giá.",
      },
      {
        id: "bao_gia",
        label: "Báo giá cho khách",
        detail: "Ô riêng, không đi kèm ô quản lý.",
        opens: "Xem ảnh khảo sát, lập khung giá, chốt và xuất Excel.",
        closed: "Không triển khai dự án nếu chưa có ô quản lý.",
      },
    ],
  },
  {
    group: "Kế toán",
    items: [{
      id: "ke_toan",
      label: "Kế toán công trình",
      detail: "Tiền của công trình, sau nghiệm thu.",
      opens: "Thanh toán và sổ quỹ từng công trình.",
      closed: "Không ghi quỹ văn phòng. Không sửa nhật ký.",
    }],
  },
  {
    group: "Nhân sự",
    items: [{
      id: "nhan_su",
      label: "Nhân sự",
      detail: "Cấp tài khoản và giao việc, không tự nâng quyền.",
      opens: "Tạo tài khoản thường, phân công công trình, tích các ô cho người khác.",
      closed: "Không sửa admin, không tự tích cho chính mình, không xóa tài khoản.",
    }],
  },
];

export function dutyLabel(id: Duty): string {
  return DUTY_GROUPS.flatMap((group) => group.items).find((item) => item.id === id)?.label || id;
}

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

export function accessDuties(role: string, duties: unknown, canQuote: boolean): Duty[] {
  if (role === "admin") return dutiesFromRole("admin", true);
  if (Array.isArray(duties)) return cleanDuties(duties);
  return dutiesFromRole(role, canQuote);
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
  if (pathname.startsWith("/audit") || pathname.startsWith("/directory") || pathname.startsWith("/reports") || pathname.startsWith("/client-quote") || pathname.startsWith("/estimate")) return "admin";
  if (pathname.startsWith("/guide") || pathname.startsWith("/account") || pathname.startsWith("/overview")) return null;
  if (pathname.startsWith("/users")) return ["nhan_su"];
  if (pathname.startsWith("/payments") || pathname.startsWith("/cash")) return ["ke_toan"];
  if (pathname.startsWith("/approvals")) return ["kiem_soat"];
  if (pathname.startsWith("/control")) return ["nhan_su"];
  if (pathname.startsWith("/surveys")) return ["thi_cong", "quan_ly", "bao_gia"];
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/project")) return ["thi_cong"];
  if (pathname.startsWith("/schedule")) return ["thi_cong", "quan_ly"];
  if (pathname.startsWith("/attendance")) return ["thi_cong", "kiem_soat"];
  const office = ["/manage", "/cost", "/changes", "/contracts", "/packages", "/stock", "/supply", "/quotes", "/letters", "/archive", "/search"];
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
