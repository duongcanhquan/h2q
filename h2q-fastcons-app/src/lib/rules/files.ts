import type { RuleTabId } from "./meiko.ts";

export type RuleFile = {
  id: string;
  tab: RuleTabId | "all";
  title: string;
  file: string;
  href: string;
};

export const RULE_FILES: RuleFile[] = [
  { id: "mte", tab: "all", title: "Excel MTE quản lý an toàn nhà thầu 15/12/2026", file: "MTE_Quan_ly_an_toan_lao_dong_nha_thau_20261215_R0.xlsx", href: "/rules-files/MTE_Quan_ly_an_toan_lao_dong_nha_thau_20261215_R0.xlsx" },
  { id: "z0810", tab: "vao", title: "Z0810 Thẻ ra vào nhà máy", file: "MMSV_Z0810_rev_01.pdf", href: "/rules-files/MMSV_Z0810_rev_01.pdf" },
  { id: "z2703", tab: "vao", title: "Z2703 Quy trình quản lý thi công", file: "MMSV_Z2703_rev_15.pdf", href: "/rules-files/MMSV_Z2703_rev_15.pdf" },
  { id: "ss", tab: "noi-quy", title: "SS Nội quy ATVSLĐ nhà thầu 2025", file: "SS_Quy_dinh_ATVSLD_nha_thau_2025.pdf", href: "/rules-files/SS_Quy_dinh_ATVSLD_nha_thau_2025.pdf" },
  { id: "z2703-gp", tab: "giay-phep", title: "Z2703 Quy trình quản lý thi công", file: "MMSV_Z2703_rev_15.pdf", href: "/rules-files/MMSV_Z2703_rev_15.pdf" },
  { id: "z2701", tab: "lua", title: "Z2701 Bảng quy định sử dụng lửa", file: "MMSV_Z2701_rev_02.pdf", href: "/rules-files/MMSV_Z2701_rev_02.pdf" },
  { id: "tldk05", tab: "tren-cao", title: "TLĐK 05 Thi công trên cao", file: "TLDK_05_rev_00.pdf", href: "/rules-files/TLDK_05_rev_00.pdf" },
  { id: "z1801", tab: "chat-thai", title: "Z1801 Quản lý chất thải thi công", file: "MMSV_Z1801_rev_04.pdf", href: "/rules-files/MMSV_Z1801_rev_04.pdf" },
  { id: "tldk06", tab: "kho", title: "TLĐK 06 Kho, gia công, văn phòng QLTC", file: "TLDK_06_rev_00.pdf", href: "/rules-files/TLDK_06_rev_00.pdf" },
  { id: "z2703-sc", tab: "su-co", title: "Z2703 Quy trình quản lý thi công", file: "MMSV_Z2703_rev_15.pdf", href: "/rules-files/MMSV_Z2703_rev_15.pdf" },
  { id: "ss-sc", tab: "su-co", title: "SS Nội quy ATVSLĐ nhà thầu 2025", file: "SS_Quy_dinh_ATVSLD_nha_thau_2025.pdf", href: "/rules-files/SS_Quy_dinh_ATVSLD_nha_thau_2025.pdf" },
  { id: "mte-loi", tab: "loi", title: "Excel MTE danh mục 264 lỗi", file: "MTE_Quan_ly_an_toan_lao_dong_nha_thau_20261215_R0.xlsx", href: "/rules-files/MTE_Quan_ly_an_toan_lao_dong_nha_thau_20261215_R0.xlsx" },
  { id: "mte-the", tab: "the", title: "Excel MTE thang điểm và thẻ phạt", file: "MTE_Quan_ly_an_toan_lao_dong_nha_thau_20261215_R0.xlsx", href: "/rules-files/MTE_Quan_ly_an_toan_lao_dong_nha_thau_20261215_R0.xlsx" },
];

export function filesForTab(tab: RuleTabId): RuleFile[] {
  const seen = new Set<string>();
  return RULE_FILES.filter((row) => row.tab === tab || row.tab === "all").filter((row) => {
    if (seen.has(row.href)) return false;
    seen.add(row.href);
    return true;
  });
}
