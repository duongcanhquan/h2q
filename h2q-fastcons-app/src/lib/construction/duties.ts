export const DUTY_IDS = [
  "thi_cong",
  "kiem_soat",
  "quan_ly",
  "bao_gia",
  "ke_toan",
  "ke_toan_truong",
  "nhan_su",
  "an_toan",
  "duyet_cong",
  "cai_dat_luong",
  "tinh_luong",
  "chot_luong",
] as const;
export type Duty = (typeof DUTY_IDS)[number];

export const DUTY_GROUPS: { group: string; items: { id: Duty; label: string; detail: string; opens: string; closed: string }[] }[] = [
  {
    group: "Hiện trường",
    items: [
      {
        id: "thi_cong",
        label: "Thi công hiện trường",
        detail: "Làm việc trên công trình được phân công.",
        opens: "Báo cáo ngày, quản lý công trình, sổ công trình, chấm công công nhân, tự chấm công, tiến độ, và thực địa khi được giao.",
        closed: "Không xác nhận số, không thấy đơn giá, không vào sổ quỹ, không điều hành đội.",
      },
      {
        id: "kiem_soat",
        label: "Xác nhận số",
        detail: "Xác nhận khối lượng và giờ. Không phải kiểm soát nhân công hay điều hành đội.",
        opens: "Ô Số chờ trên bảng điều khiển, và nút Xác nhận trong chấm công.",
        closed: "Không điều hành đội. Không thấy đơn giá. Không xác nhận công trình chưa được vào.",
      },
      {
        id: "quan_ly",
        label: "Quản lý công trình",
        detail: "Sổ văn phòng và mở công trình.",
        opens: "Báo cáo ngày, sổ công trình, chấm công, tiến độ, kho dữ liệu, kho và các sổ văn phòng. Thêm khách hàng và nhân công. Nút Mở công trình mới.",
        closed: "Không vào sổ cái, sổ quỹ hay thanh toán. Không thêm nhà thầu hay nhà cung cấp. Không thấy đơn giá nếu chưa tích Báo giá. Không cấp tài khoản.",
      },
      {
        id: "bao_gia",
        label: "Báo giá cho khách",
        detail: "Ô riêng, không đi kèm ô quản lý.",
        opens: "Xem ảnh khảo sát, lập khung giá, chốt và xuất Excel.",
        closed: "Không triển khai dự án nếu chưa có ô quản lý.",
      },
      {
        id: "an_toan",
        label: "Admin hiện trường và an toàn",
        detail: "Ghi giấy tờ, danh sách vào cổng và theo dõi hạn. Không giữ lương.",
        opens: "Hồ sơ vào cổng: giấy người, giấy máy, danh sách người và xe, ảnh và file scan, màn theo dõi thiếu hạn.",
        closed: "Không cấp tài khoản, không sửa lương, không thấy đơn giá, không vào sổ quỹ.",
      },
    ],
  },
  {
    group: "Nhân sự",
    items: [
      {
        id: "nhan_su",
        label: "Hồ sơ người",
        detail: "Cấp tài khoản và sửa hồ sơ. Không tự nâng quyền.",
        opens: "Người dùng, Điều hành đội, hồ sơ nhân sự. Tạo tài khoản thường, giao công trình, tích ô cho người khác.",
        closed: "Không sửa superadmin, không tự sửa quyền của mình, không xóa tài khoản, không tạo superadmin.",
      },
      {
        id: "duyet_cong",
        label: "Duyệt công",
        detail: "Duyệt làm thêm, sửa ngày, tổng kết tháng.",
        opens: "Tổng kết tháng, danh sách chờ duyệt, tải Excel chấm công nhân viên, chốt tháng.",
        closed: "Không sửa công thức lương. Không chốt kỳ lương.",
      },
    ],
  },
  {
    group: "Lương",
    items: [
      {
        id: "cai_dat_luong",
        label: "Cài đặt lương",
        detail: "Sửa số công chuẩn, hệ số, BHXH, thuế, ngày lễ.",
        opens: "Màn Cài đặt lương.",
        closed: "Không tự chốt kỳ lương.",
      },
      {
        id: "tinh_luong",
        label: "Tính lương",
        detail: "Nhập K, phép, tạm ứng, tính và rà soát.",
        opens: "Cửa sổ làm lương: nhập, tính, rà soát.",
        closed: "Không khóa kỳ. Không đổi cài đặt chung.",
      },
      {
        id: "chot_luong",
        label: "Chốt lương",
        detail: "Khóa kỳ lương sau khi rà soát.",
        opens: "Nút chốt lương và xuất bảng lương.",
        closed: "Không mở khóa kỳ. Chỉ superadmin mở khóa.",
      },
    ],
  },
  {
    group: "Kế toán",
    items: [
      {
        id: "ke_toan",
        label: "Kế toán viên",
        detail: "Ghi chứng từ hàng ngày. Không chốt sổ.",
        opens: "Sổ kế toán để ghi và xem báo cáo. Tiền để mở sổ quỹ, thanh toán và ghi lương vào sổ cái.",
        closed: "Không kết chuyển, không ghi vốn, không vào quỹ văn phòng, không sửa mức lương.",
      },
      {
        id: "ke_toan_truong",
        label: "Kế toán trưởng",
        detail: "Chịu trách nhiệm sổ sách và được làm mọi việc của kế toán viên.",
        opens: "Mọi việc của kế toán viên, cộng kết chuyển, số dư đầu kỳ, quỹ văn phòng, kiểm soát sổ và sửa mức lương.",
        closed: "Không cấp tài khoản. Không sửa hồ sơ công trình.",
      },
    ],
  },
];

export function dutyLabel(id: Duty): string {
  return DUTY_GROUPS.flatMap((group) => group.items).find((item) => item.id === id)?.label || id;
}

const ALL: Duty[] = [...DUTY_IDS];

export function isDuty(value: string): value is Duty {
  return (DUTY_IDS as readonly string[]).includes(value);
}

export function fullAccess(role: string) {
  return role === "superadmin";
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
  if (fullAccess(role)) return [...ALL];
  if (Array.isArray(duties)) return cleanDuties(duties);
  return dutiesFromRole(role, canQuote);
}

export function dutiesFromRole(role: string, canQuote: boolean): Duty[] {
  if (fullAccess(role)) return [...ALL];
  if (role === "admin") return [];
  const duties: Duty[] = ["thi_cong"];
  if (role === "approver") duties.push("quan_ly", "kiem_soat");
  if (canQuote) duties.push("bao_gia");
  return ALL.filter((id) => duties.includes(id));
}

export function canManageOffice(role: string, duties: readonly string[]) {
  return fullAccess(role) || duties.includes("quan_ly");
}

export function allowsDuty(role: string, duties: readonly string[], duty: Duty): boolean {
  if (fullAccess(role)) return true;
  if (duties.includes(duty)) return true;
  if (duty === "ke_toan" && duties.includes("ke_toan_truong")) return true;
  if (duty === "nhan_su" && duties.includes("duyet_cong")) return false;
  return false;
}

export function pathDuties(pathname: string): Duty[] | "admin" | null {
  const [path, query] = pathname.split("?");
  const tab = new URLSearchParams(query || "").get("tab");
  if (path.startsWith("/audit") || path.startsWith("/reports") || path.startsWith("/client-quote") || path.startsWith("/estimate")) return "admin";
  if (path.startsWith("/directory")) return ["quan_ly"];
  if (path.startsWith("/accounting") && tab === "kiem-soat") return ["ke_toan_truong"];
  if (path.startsWith("/accounting") || path.startsWith("/payments") || path.startsWith("/cash")) return ["ke_toan", "ke_toan_truong"];
  if (pathname === "/account" || pathname.startsWith("/account/") || pathname.startsWith("/guide") || pathname.startsWith("/rules") || pathname.startsWith("/overview")) return null;
  if (pathname.startsWith("/users")) return ["nhan_su"];
  if (pathname.startsWith("/approvals")) return ["kiem_soat"];
  if (pathname.startsWith("/control")) return ["nhan_su"];
  if (pathname.startsWith("/pay-setup")) return ["cai_dat_luong"];
  if (pathname.startsWith("/people") && tab === "luong") return ["nhan_su", "ke_toan", "ke_toan_truong", "tinh_luong", "chot_luong"];
  if (pathname.startsWith("/people") && tab === "cham-cong") return ["nhan_su", "duyet_cong"];
  if (pathname.startsWith("/people")) return ["nhan_su", "ke_toan", "ke_toan_truong", "tinh_luong"];
  if (pathname.startsWith("/gate")) return ["an_toan", "nhan_su", "quan_ly"];
  if (pathname.startsWith("/surveys")) return ["thi_cong", "quan_ly", "bao_gia"];
  if (pathname.startsWith("/day")) return ["thi_cong", "quan_ly"];
  if (pathname.startsWith("/dashboard")) return ["thi_cong", "quan_ly"];
  if (pathname.startsWith("/project")) return ["thi_cong"];
  if (pathname.startsWith("/schedule")) return ["thi_cong", "quan_ly"];
  if (pathname.startsWith("/attendance")) return null;
  if (pathname === "/manage" || pathname.startsWith("/manage/")) return ["thi_cong", "quan_ly"];
  const office = ["/cost", "/changes", "/contracts", "/packages", "/stock", "/supply", "/quotes", "/letters", "/archive", "/search"];
  if (office.some((href) => pathname === href || pathname.startsWith(`${href}/`))) return ["quan_ly"];
  return null;
}

export function canOpenPath(role: string, duties: readonly string[], pathname: string): boolean {
  const need = pathDuties(pathname);
  if (need == null) return true;
  if (need === "admin") return fullAccess(role);
  if (fullAccess(role)) return true;
  return need.some((duty) => duties.includes(duty) || (duty === "ke_toan" && duties.includes("ke_toan_truong")));
}

export function canReviewAttendance(role: string, duties: readonly string[]) {
  return fullAccess(role) || duties.includes("nhan_su") || duties.includes("duyet_cong");
}

export function canRunPayroll(role: string, duties: readonly string[]) {
  return fullAccess(role) || duties.includes("tinh_luong") || duties.includes("ke_toan_truong") || duties.includes("nhan_su");
}

export function canLockPayroll(role: string, duties: readonly string[]) {
  return fullAccess(role) || duties.includes("chot_luong");
}

export function canEditPaySetup(role: string, duties: readonly string[]) {
  return fullAccess(role) || duties.includes("cai_dat_luong");
}
