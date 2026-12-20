export function companyProgress(works: { status: string; percent: number }[]) {
  const open = works.filter((work) => work.status === "Đang thi công" || work.status === "Tạm dừng");
  const done = works.filter((work) => work.status === "Hoàn thành").length;
  const average = open.length ? Math.round(open.reduce((sum, work) => sum + work.percent, 0) / open.length) : 0;
  return { open: open.length, done, average };
}

export function dayLabour(diaryLabour: number | null | undefined, presentCount: number) {
  const recorded = Number(diaryLabour) || 0;
  if (recorded > 0) return recorded;
  return Math.max(0, Math.round(Number(presentCount) || 0));
}

export function dayBars(
  days: { date: string; lines: unknown[]; issues: unknown[]; labour?: number | null }[],
  limit = 14,
) {
  return [...days]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-limit)
    .map((day) => ({
      date: day.date,
      work: day.lines.length,
      issues: day.issues.length,
      labour: Number(day.labour) || 0,
    }));
}

export function valueProgress(items: { planned_qty?: number; rate?: number; executed_qty?: number; actual_qty?: number }[]) {
  let plan = 0;
  let done = 0;
  let qtyPlan = 0;
  let qtyDone = 0;
  for (const item of items) {
    const planned = Math.max(0, Number(item.planned_qty) || 0);
    const executed = Math.max(0, Number(item.executed_qty ?? item.actual_qty) || 0);
    if (planned > 0) {
      qtyPlan += planned;
      qtyDone += Math.min(planned, executed);
    }
    const rate = Math.max(0, Number(item.rate) || 0);
    const value = planned * rate;
    if (value <= 0) continue;
    plan += value;
    done += Math.min(planned, executed) * rate;
  }
  if (plan > 0) return Math.round((done / plan) * 100);
  if (qtyPlan > 0) return Math.round((qtyDone / qtyPlan) * 100);
  return null;
}

export function taskSplit(tasks: { status?: string; actual_end?: string | null; is_group?: number }[]) {
  const leaves = tasks.filter((task) => !task.is_group);
  const done = leaves.filter((task) => task.status === "Completed" || task.status === "Closed" || Boolean(task.actual_end)).length;
  return { done, open: leaves.length - done, total: leaves.length };
}
