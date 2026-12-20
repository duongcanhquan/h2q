import { DISASTERS, GLOSSARY, GROUPS, VIOLATIONS } from "./catalog.ts";
import { RULE_FILES } from "./files.ts";
import { MEIKO_SECTIONS, RULE_TABS, type RuleTabId } from "./meiko.ts";

export type SearchHit = {
  id: string;
  tab: RuleTabId;
  title: string;
  detail: string;
};

function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .trim();
}

function hit(id: string, tab: RuleTabId, title: string, detail: string): SearchHit {
  return { id, tab, title, detail };
}

export function searchRules(query: string): SearchHit[] {
  const q = fold(query);
  if (!q) return [];
  const hits: SearchHit[] = [];
  const numeric = /^\d+$/.test(q) ? Number(q) : null;

  for (const tab of RULE_TABS) {
    if (fold(`${tab.label} ${tab.hint} ${tab.doc}`).includes(q)) {
      hits.push(hit(`tab-${tab.id}`, tab.id, tab.label, tab.doc));
    }
  }

  for (const section of MEIKO_SECTIONS) {
    const blob = fold(`${section.doc} ${section.title} ${section.items.map((item) => `${item.title} ${item.body}`).join(" ")}`);
    if (blob.includes(q) || fold(section.doc).includes(q)) {
      hits.push(hit(`meiko-${section.id}`, section.tab, section.title, section.doc));
    }
    for (const item of section.items) {
      if (fold(`${item.title} ${item.body}`).includes(q)) {
        hits.push(hit(`meiko-${section.id}-${item.id}`, section.tab, item.title, item.body));
      }
    }
  }

  for (const group of GROUPS) {
    if (fold(`nhom ${group.id} ${group.name} ${group.ref}`).includes(q)) {
      hits.push(hit(`nhom-${group.id}`, "loi", `Nhóm ${group.id}: ${group.name}`, group.ref));
    }
  }

  for (const row of VIOLATIONS) {
    const blob = fold(`${row.stt} ${row.title} ${row.capa} ${row.points}`);
    if ((numeric != null && (row.stt === numeric || String(row.stt).includes(q))) || blob.includes(q)) {
      hits.push(hit(`loi-${row.stt}`, "loi", `Lỗi ${row.stt} · ${row.points} điểm`, row.title));
    }
  }

  for (const row of DISASTERS) {
    if (fold(`${row.id} ${row.title} tham hoa the ${row.card}`).includes(q) || (numeric != null && row.id === numeric)) {
      hits.push(hit(`tham-hoa-${row.id}`, "the", `Thảm họa ${row.id}`, row.title));
    }
  }

  for (const row of GLOSSARY) {
    if (fold(`${row.term} ${row.detail}`).includes(q)) {
      hits.push(hit(`tu-${row.stt}`, "the", row.term, row.detail));
    }
  }

  for (const row of RULE_FILES) {
    if (fold(`${row.title} ${row.file}`).includes(q)) {
      hits.push(hit(`file-${row.id}`, row.tab === "all" ? "the" : row.tab, row.title, row.file));
    }
  }

  const seen = new Set<string>();
  return hits.filter((row) => {
    if (seen.has(row.id)) return false;
    seen.add(row.id);
    return true;
  });
}
