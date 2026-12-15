export const DUTY_IDS = ["thi_cong", "kiem_soat", "quan_ly", "bao_gia", "ke_toan", "nhan_su"] as const;
export type Duty = (typeof DUTY_IDS)[number];

export const DUTY_GROUPS: { group: string; items: { id: Duty; label: string; detail: string; opens: string; closed: string }[] }[] = [
  {
    group: "Thi công",
    items: [{
      id: "thi_cong",
      label: "Thi công hiện trường",
      detail: "Làm việc trên công trình được phân công.",
      opens: "Quản lý công trình, ngày công trường, chấm công, và phiếu thực địa khi được giao.",
      closed: "Không xác nhận số, không thấy đơn giá, không vào sổ quỹ.",
    }],
  },
  {
    group: "Kiểm soát",
    items: [{
      id: "kiem_soat",
      label: "Xác nhận số",
      detail: "Xác nhận khối lượng và giờ. Không phải kiểm soát nhân công hay điều hành đội.",
      opens: "Ô Số chờ trên bảng điều khiển, và nút Xác nhận trong chấm công.",
      closed: "Không điều hành đội. Không thấy đơn giá. Không xác nhận công trình chưa được vào.",
    }],
  },
  {
    group: "Quản lý",
    items: [
      {
        id: "quan_ly",
        label: "Quản lý công trình",
        detail: "Sổ văn phòng và mở công trình.",
        opens: "Sổ công trình, kho dữ liệu, kho vật tư, và nút Mở công trình mới.",
        closed: "Không thêm dòng vào kho dữ liệu. Không thấy đơn giá nếu chưa tích Báo giá. Văn thư đang ẩn.",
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
      opens: "Người dùng và Điều hành đội. Tạo tài khoản thường, giao công trình, tích ô cho người khác.",
      closed: "Không sửa admin, không tự sửa quyền của mình, không xóa tài khoản, không tạo admin.",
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
  if (pathname.startsWith("/audit") || pathname.startsWith("/reports") || pathname.startsWith("/client-quote") || pathname.startsWith("/estimate")) return "admin";
  if (pathname.startsWith("/directory")) return ["quan_ly"];
  if (pathname.startsWith("/guide") || pathname.startsWith("/account") || pathname.startsWith("/overview")) return null;
  if (pathname.startsWith("/users")) return ["nhan_su"];
  if (pathname.startsWith("/payments") || pathname.startsWith("/cash")) return ["ke_toan"];
  if (pathname.startsWith("/approvals")) return ["kiem_soat"];
  if (pathname.startsWith("/control")) return ["nhan_su"];
  if (pathname.startsWith("/surveys")) return ["thi_cong", "quan_ly", "bao_gia"];
  if (pathname.startsWith("/dashboard")) return ["thi_cong", "quan_ly"];
  if (pathname.startsWith("/project")) return ["thi_cong"];
  if (pathname.startsWith("/schedule")) return ["thi_cong", "quan_ly"];
  if (pathname.startsWith("/attendance")) return ["thi_cong", "kiem_soat", "quan_ly"];
  if (pathname === "/manage" || pathname.startsWith("/manage/")) return ["thi_cong", "quan_ly"];
  const office = ["/cost", "/changes", "/contracts", "/packages", "/stock", "/supply", "/quotes", "/letters", "/archive", "/search"];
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
