export function companyProgress(works: { status: string; percent: number }[]) {
  const open = works.filter((work) => work.status !== "Đã hủy" && work.status !== "Hoàn thành");
  const done = works.filter((work) => work.status === "Hoàn thành").length;
  const average = open.length ? Math.round(open.reduce((sum, work) => sum + work.percent, 0) / open.length) : 0;
  return { open: open.length, done, average };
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
  for (const item of items) {
    const planned = Math.max(0, Number(item.planned_qty) || 0);
    const rate = Math.max(0, Number(item.rate) || 0);
    const value = planned * rate;
    if (value <= 0) continue;
    plan += value;
    const executed = Math.max(0, Number(item.executed_qty ?? item.actual_qty) || 0);
    done += Math.min(planned, executed) * rate;
  }
  if (plan <= 0) return null;
  return Math.round((done / plan) * 100);
}

export function taskSplit(tasks: { status?: string; is_group?: number }[]) {
  const leaves = tasks.filter((task) => !task.is_group);
  const done = leaves.filter((task) => task.status === "Completed" || task.status === "Closed").length;
  return { done, open: leaves.length - done, total: leaves.length };
}
