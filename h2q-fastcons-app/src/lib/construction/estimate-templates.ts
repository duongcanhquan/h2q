export type EstimateLine = { code: string; description: string; unit: string };
export type EstimateSection = { code: string; name: string; lines: EstimateLine[] };
export type EstimateTemplate = { id: string; name: string; detail: string; sections: EstimateSection[] };

export const ESTIMATE_TEMPLATES: EstimateTemplate[] = [
  {
    id: "phan-tho",
    name: "Phần thô",
    detail: "Chuẩn bị mặt bằng và kết cấu.",
    sections: [
      {
        code: "01",
        name: "Chuẩn bị",
        lines: [
          { code: "01.01", description: "Dọn mặt bằng", unit: "m2" },
          { code: "01.02", description: "Đào đất móng", unit: "m3" },
          { code: "01.03", description: "Đắp đất hoàn trả", unit: "m3" },
        ],
      },
      {
        code: "02",
        name: "Kết cấu",
        lines: [
          { code: "02.01", description: "Bê tông móng", unit: "m3" },
          { code: "02.02", description: "Cốt thép", unit: "kg" },
          { code: "02.03", description: "Xây tường", unit: "m2" },
          { code: "02.04", description: "Ván khuôn", unit: "m2" },
        ],
      },
    ],
  },
  {
    id: "hoan-thien",
    name: "Hoàn thiện",
    detail: "Tô, lát, sơn, trần.",
    sections: [
      {
        code: "03",
        name: "Hoàn thiện",
        lines: [
          { code: "03.01", description: "Tô trát tường", unit: "m2" },
          { code: "03.02", description: "Lát nền", unit: "m2" },
          { code: "03.03", description: "Sơn nước", unit: "m2" },
          { code: "03.04", description: "Trần thạch cao", unit: "m2" },
        ],
      },
    ],
  },
  {
    id: "dien-nuoc",
    name: "Điện nước",
    detail: "Điểm điện, ống nước, thiết bị.",
    sections: [
      {
        code: "04",
        name: "Điện nước",
        lines: [
          { code: "04.01", description: "Điểm điện", unit: "cái" },
          { code: "04.02", description: "Ống cấp thoát nước", unit: "m" },
          { code: "04.03", description: "Thiết bị vệ sinh", unit: "bộ" },
        ],
      },
    ],
  },
];

export function isSectionCode(code: string) {
  const local = code.split("/").pop() || code;
  return !local.includes(".");
}
