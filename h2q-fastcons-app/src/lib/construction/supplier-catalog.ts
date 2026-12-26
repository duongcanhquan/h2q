export const QUOTE_PHOTO_EDGE = 960;

export type GroupKind = "vat_lieu" | "may_moc";
export type DealKind = "ban" | "thue";

export type SeedGroup = { kind: GroupKind; name: string; sort_no: number };

export type OfferRow = {
  supplierName: string;
  itemName: string;
  price: number;
  assigned: boolean;
  areaHit: boolean;
  deal: DealKind | "";
  meters?: number | null;
};

export const SEED_GROUPS: SeedGroup[] = [
  "Sắt thép",
  "Xi măng, vữa",
  "Cát, đá, cấp phối",
  "Gạch, block",
  "Bê tông",
  "Cốp pha, giàn giáo",
  "Tôn, mái, panel",
  "Sơn, chống thấm",
  "Điện",
  "Nước, ống",
  "Nhôm kính",
  "Hoàn thiện",
  "Gỗ",
  "Bảo hộ, an toàn",
  "Công cụ, máy",
  "Khác",
].map((name, index) => ({ kind: "vat_lieu" as const, name, sort_no: index + 1 }));

SEED_GROUPS.push(
  ...[
    "Máy đào, xúc",
    "Máy ủi, lu",
    "Cẩu, nâng",
    "Xe vận chuyển",
    "Máy trộn, bơm bê tông",
    "Máy cắt, khoan, mài",
    "Máy hàn",
    "Máy phát điện",
    "Máy nén khí",
    "Giàn giáo, vận thăng",
    "Đầm, thước, máy đo",
    "Máy bơm nước",
    "Máy khác",
  ].map((name, index) => ({ kind: "may_moc" as const, name, sort_no: index + 1 })),
);

export type MapPoint = { lat: number; lng: number };

export function mapPoint(value: string | null | undefined): MapPoint | null {
  const text = String(value || "").trim();
  if (!text) return null;
  const patterns = [
    /[?&]q=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/i,
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /[?&]ll=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/i,
    /(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
  ];
  for (const pattern of patterns) {
    const hit = pattern.exec(text);
    if (!hit) continue;
    const lat = Number(hit[1]);
    const lng = Number(hit[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      return { lat, lng };
    }
  }
  return null;
}

export function metersApart(from: MapPoint | null, to: MapPoint | null) {
  if (!from || !to) return null;
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function foldSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLocaleLowerCase("vi")
    .trim();
}

export function areaMatch(area: string, addresses: string[]) {
  const needle = foldSearch(area);
  if (!needle) return false;
  return addresses.some((address) => {
    const hay = foldSearch(address);
    return Boolean(hay) && (hay.includes(needle) || needle.includes(hay));
  });
}

export function rankOffers<T extends OfferRow>(rows: T[], input: { showRates: boolean; deal?: DealKind | "" }) {
  const deal = input.deal || "";
  const kept = rows.filter((row) => !deal || !row.deal || row.deal === deal);
  return [...kept].sort((left, right) => {
    if (left.assigned !== right.assigned) return left.assigned ? -1 : 1;
    if (left.areaHit !== right.areaHit) return left.areaHit ? -1 : 1;
    const leftMeters = left.meters;
    const rightMeters = right.meters;
    if (leftMeters != null && rightMeters != null && leftMeters !== rightMeters) return leftMeters - rightMeters;
    if (leftMeters != null && rightMeters == null) return -1;
    if (leftMeters == null && rightMeters != null) return 1;
    if (input.showRates && left.price !== right.price) return left.price - right.price;
    return left.supplierName.localeCompare(right.supplierName, "vi") || left.itemName.localeCompare(right.itemName, "vi");
  });
}

export function matchesQuery(query: string, parts: Array<string | null | undefined>) {
  const needle = foldSearch(query);
  if (!needle) return true;
  return parts.some((part) => foldSearch(part || "").includes(needle));
}
