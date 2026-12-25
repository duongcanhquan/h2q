export type DeskFinding = { id: string; title: string; areaId: string };
export type DeskLine = { code: string; description: string; unit: string; qty: string; rate: string; findingId: string };
export type QuoteDraft = { code: string; description: string; unit: string; qty: number; rate: number; findingId: string };
export type BoqDraft = { code: string; description: string; unit: string; planned_qty: number; rate: number; findingId: string };

export function findingCaption(area: string, title: string, photoCount: number) {
  return [title.trim(), area.trim(), `${photoCount} ảnh`].filter(Boolean).join(" · ");
}

export function quoteLineGaps(lines: { description: string; unit: string; qty: string; rate: string }[]) {
  const gaps: string[] = [];
  for (const line of lines) {
    const name = line.description.trim();
    if (!name && !line.qty.trim() && !line.rate.trim()) continue;
    if (!line.unit.trim()) gaps.push(`${name || "Dòng trống"} chưa có đơn vị`);
    if (!line.rate.trim()) gaps.push(`${name || "Dòng trống"} chưa có đơn giá`);
  }
  return gaps;
}

export function linesForArea<T extends { findingId: string }>(lines: T[], findings: { id: string; areaId: string }[], areaId: string) {
  if (!areaId) return lines;
  const ids = new Set(findings.filter((finding) => finding.areaId === areaId).map((finding) => finding.id));
  return lines.filter((line) => !line.findingId || ids.has(line.findingId));
}

export function seedDeskLines(findings: { id: string; title: string }[], existing: DeskLine[]): DeskLine[] {
  const covered = new Set(existing.map((line) => line.findingId).filter(Boolean));
  const added = findings
    .filter((finding) => finding.title.trim() && !covered.has(finding.id))
    .map((finding) => ({
      code: "",
      description: finding.title.trim(),
      unit: "",
      qty: "1",
      rate: "",
      findingId: finding.id,
    }));
  return [...existing.filter((line) => line.description.trim() || line.qty.trim() || line.rate.trim() || line.findingId), ...added];
}

export function boqDraftsFromQuote(lines: QuoteDraft[]): BoqDraft[] {
  const used = new Set<string>();
  return lines.map((line, index) => {
    const n = index + 1;
    let code = line.code.trim() || `HM-${String(n).padStart(2, "0")}`;
    while (used.has(code)) code = `${code}-${n}`;
    used.add(code);
    return {
      code,
      description: line.description.trim(),
      unit: line.unit.trim(),
      planned_qty: Number(line.qty) || 0,
      rate: Number(line.rate) || 0,
      findingId: line.findingId.trim(),
    };
  });
}

export function deskIsDirty(current: DeskLine[], saved: DeskLine[], note: string, savedNote: string) {
  if (note !== savedNote) return true;
  if (current.length !== saved.length) return true;
  return current.some((line, index) => {
    const other = saved[index];
    return !other
      || line.code !== other.code
      || line.description !== other.description
      || line.unit !== other.unit
      || line.qty !== other.qty
      || line.rate !== other.rate
      || line.findingId !== other.findingId;
  });
}

export function copyQuoteReady(status: string) {
  return status === "trien_khai";
}

export function keepDeskDrafts(
  items: { name: string; unit?: string | null; planned_qty?: number; rate?: number }[],
  previousItems: { name: string; unit?: string | null; planned_qty?: number; rate?: number }[],
  drafts: Record<string, { unit: string; planned_qty: string; rate: string }>,
) {
  const before = new Map(previousItems.map((item) => [item.name, item]));
  const next: Record<string, { unit: string; planned_qty: string; rate: string }> = {};
  for (const item of items) {
    const server = { unit: item.unit || "", planned_qty: String(item.planned_qty || 0), rate: String(item.rate || 0) };
    const draft = drafts[item.name];
    const prior = before.get(item.name);
    const dirty = Boolean(draft && prior && (
      draft.unit !== (prior.unit || "")
      || draft.planned_qty !== String(prior.planned_qty || 0)
      || draft.rate !== String(prior.rate || 0)
    ));
    next[item.name] = dirty && draft ? draft : server;
  }
  return next;
}

export function findingForBoq<T extends { id: string; title: string }>(
  item: { finding_id?: string | null; description?: string },
  taskName: string,
  findings: T[],
): T | null {
  if (item.finding_id) return findings.find((finding) => finding.id === item.finding_id) || null;
  return matchFinding(`${taskName} ${item.description || ""}`, findings);
}

export function matchFinding<T extends { title: string }>(text: string, findings: T[]): T | null {
  const hay = text.trim().toLocaleLowerCase("vi");
  if (!hay) return null;
  const hits = findings
    .filter((finding) => finding.title.trim() && hay.includes(finding.title.trim().toLocaleLowerCase("vi")))
    .sort((left, right) => right.title.length - left.title.length);
  return hits[0] || null;
}
