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
    if (input.showRates && left.price !== right.price) return left.price - right.price;
    return left.supplierName.localeCompare(right.supplierName, "vi") || left.itemName.localeCompare(right.itemName, "vi");
  });
}

export function matchesQuery(query: string, parts: Array<string | null | undefined>) {
  const needle = foldSearch(query);
  if (!needle) return true;
  return parts.some((part) => foldSearch(part || "").includes(needle));
}
