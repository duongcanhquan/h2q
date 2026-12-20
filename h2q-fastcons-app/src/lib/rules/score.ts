export type CardId = "cai_tien" | "vang" | "cam" | "do";

export const CARD_ORDER: CardId[] = ["cai_tien", "vang", "cam", "do"];

export const CARD_BANDS: {
  id: CardId;
  label: string;
  day: string;
  week: string;
  month: string;
  action: string;
}[] = [
  {
    id: "cai_tien",
    label: "Vùng cần cải tiến",
    day: "0 – 25 điểm",
    week: "0 – 100 điểm",
    month: "0 – 300 điểm",
    action: "Nhắc nhở Toolbox Meeting đầu ca. Nhà thầu tự cải tiến, khắc phục theo hạn định yêu cầu.",
  },
  {
    id: "vang",
    label: "Thẻ vàng",
    day: "26 – 45 điểm",
    week: "101 – 280 điểm",
    month: "301 – 540 điểm",
    action: "Lập biên bản. Bắt buộc nộp CAPA trong 24 giờ. Phó Tổng Giám Đốc nhà thầu gửi mail nêu ý kiến, cam kết tới MTE, cc CĐT và các bên liên quan.",
  },
  {
    id: "cam",
    label: "Thẻ cam",
    day: "46 – 70 điểm",
    week: "281 – 500 điểm",
    month: "541 – 1500 điểm",
    action: "Lập biên bản. Dừng thi công phân đoạn 4 – 8 giờ. Bắt buộc nộp CAPA trong 24 giờ. Tổng Giám Đốc nhà thầu gửi mail. Thay cán bộ an toàn chuyên trách của nhà thầu.",
  },
  {
    id: "do",
    label: "Thẻ đỏ",
    day: "> 70 điểm hoặc ≥ 3 lỗi 15 điểm",
    week: "> 500 điểm",
    month: "> 1500 điểm",
    action: "Lệnh STOP-WORK toàn gói thầu. Xem xét trục xuất hoặc chấm dứt hợp đồng, cấm tham gia các dự án của Meiko.",
  },
];

const RANK: Record<CardId, number> = { cai_tien: 0, vang: 1, cam: 2, do: 3 };

export function worseCard(a: CardId, b: CardId): CardId {
  return RANK[a] >= RANK[b] ? a : b;
}

function cardFromDay(day: number, fifteenCount: number): CardId {
  if (day > 70 || fifteenCount >= 3) return "do";
  if (day >= 46) return "cam";
  if (day >= 26) return "vang";
  return "cai_tien";
}

function cardFromWeek(week: number): CardId {
  if (week > 500) return "do";
  if (week >= 281) return "cam";
  if (week >= 101) return "vang";
  return "cai_tien";
}

function cardFromMonth(month: number): CardId {
  if (month > 1500) return "do";
  if (month >= 541) return "cam";
  if (month >= 301) return "vang";
  return "cai_tien";
}

export function cardFromScores(input: { day: number; week: number; month: number; fifteenCount: number }): CardId {
  return worseCard(worseCard(cardFromDay(input.day, input.fifteenCount), cardFromWeek(input.week)), cardFromMonth(input.month));
}

export function repeatPoints(base: number, occurrence: number): number {
  if (occurrence <= 1) return base;
  const factor = occurrence === 2 ? 1.2 : 1.5;
  return Math.round(base * factor * 10) / 10;
}

export function cardLabel(id: CardId): string {
  return CARD_BANDS.find((band) => band.id === id)?.label || id;
}
