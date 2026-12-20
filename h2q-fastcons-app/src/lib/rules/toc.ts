import { DISASTERS, GLOSSARY, GROUPS } from "./catalog.ts";
import { MEIKO_SECTIONS, type RuleTabId } from "./meiko.ts";

export type TocItem = { id: string; title: string };

export function tocForTab(tab: RuleTabId): TocItem[] {
  if (tab === "the") {
    return [
      { id: "the-he-thong", title: "Hệ thống thẻ phạt MTE" },
      { id: "the-mau", title: "Bốn màu thẻ" },
      { id: "the-thuoc", title: "Thanh điểm ngày tuần tháng" },
      { id: "the-dong", title: "Hình động cách tính" },
      { id: "the-tai-pham", title: "Hệ số tái phạm" },
      { id: "the-tham-hoa", title: "15 sự cố thảm họa" },
      ...DISASTERS.map((row) => ({ id: `tham-hoa-${row.id}`, title: `Thảm họa ${row.id}` })),
      { id: "the-nhom", title: "16 nhóm lỗi" },
      { id: "the-thuat-ngu", title: "Thuật ngữ" },
      ...GLOSSARY.map((row) => ({ id: `tu-${row.stt}`, title: row.term })),
    ];
  }
  if (tab === "loi") {
    return GROUPS.map((group) => ({ id: `nhom-${group.id}`, title: `Nhóm ${group.id}: ${group.name}` }));
  }
  const items: TocItem[] = [];
  for (const section of MEIKO_SECTIONS.filter((row) => row.tab === tab)) {
    items.push({ id: `meiko-${section.id}`, title: section.title });
    for (const item of section.items) {
      items.push({ id: `meiko-${section.id}-${item.id}`, title: item.title });
    }
  }
  return items;
}
