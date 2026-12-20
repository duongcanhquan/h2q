import { DUTY_IDS, dutyLabel, type Duty } from "./duties.ts";

export type MemberRole = "engineer" | "approver" | "admin";

export function filterPeople<T extends { full_name: string; email: string }>(people: T[], query: string): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return people;
  return people.filter((row) => row.full_name.toLowerCase().includes(needle) || row.email.toLowerCase().includes(needle));
}

export function dutySummary(role: string, duties: readonly string[]): string {
  if (role === "admin") return "Giám đốc";
  const labels = duties.map((duty) => dutyLabel(duty as Duty)).filter(Boolean);
  return labels.join(", ") || "Chưa giao quyền";
}

export function toggleDuty(duties: readonly Duty[], duty: Duty, on: boolean): Duty[] {
  const next = new Set(duties);
  if (on) next.add(duty);
  else next.delete(duty);
  return DUTY_IDS.filter((id) => next.has(id));
}

export function projectChecks(role: MemberRole | "" | undefined) {
  return {
    enter: role === "engineer" || role === "approver" || role === "admin",
    field: role === "approver",
    books: role === "admin",
  };
}

export function roleFromProjectChecks(checks: { enter: boolean; field: boolean; books: boolean }): MemberRole | "" {
  if (!checks.enter) return "";
  if (checks.books) return "admin";
  if (checks.field) return "approver";
  return "engineer";
}

export function assignmentsFromAssigned(assigned: Record<string, MemberRole | "">) {
  return Object.entries(assigned)
    .filter((entry): entry is [string, MemberRole] => entry[1] === "engineer" || entry[1] === "approver" || entry[1] === "admin")
    .map(([project_id, member_role]) => ({ project_id, member_role }));
}
