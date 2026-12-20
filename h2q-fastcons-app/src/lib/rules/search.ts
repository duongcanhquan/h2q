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

export function searchJumpId(hit: SearchHit): string {
  if (hit.id.startsWith("file-")) return "tai-file";
  if (hit.id.startsWith("tab-")) return `tab-${hit.tab}`;
  return hit.id;
}

export function searchRules(query: string): SearchHit[] {
  const q = fold(query);
  if (!q) return [];
  const hits: SearchHit[] = [];
  const numbered = q.match(/^(?:loi|nhom|tham hoa)\s*(\d+)$/);
  const numeric = /^\d+$/.test(q) ? Number(q) : numbered ? Number(numbered[1]) : null;
  const numberedKind = numbered
    ? numbered[0].startsWith("loi")
      ? "loi"
      : numbered[0].startsWith("nhom")
        ? "nhom"
        : "tham"
    : numeric != null
      ? "bare"
      : null;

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
    const named = numberedKind === "nhom" || numberedKind === "bare";
    if ((named && group.id === numeric) || (!named && fold(`nhom ${group.id} ${group.name} ${group.ref}`).includes(q))) {
      hits.push(hit(`nhom-${group.id}`, "loi", `Nhóm ${group.id}: ${group.name}`, group.ref));
    }
  }

  for (const row of VIOLATIONS) {
    const blob = fold(`${row.stt} ${row.title} ${row.capa} ${row.points}`);
    const named = numberedKind === "loi" || numberedKind === "bare";
    if ((named && row.stt === numeric) || (!named && blob.includes(q))) {
      hits.push(hit(`loi-${row.stt}`, "loi", `Lỗi ${row.stt} · ${row.points} điểm`, row.title));
    }
  }

  for (const row of DISASTERS) {
    const named = numberedKind === "tham" || numberedKind === "bare";
    if ((named && row.id === numeric) || (!named && fold(`${row.id} ${row.title} tham hoa the ${row.card}`).includes(q))) {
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
