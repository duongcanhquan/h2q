import { DUTY_IDS, dutyLabel, type Duty } from "./duties.ts";
import { foldSearch } from "./supplier-catalog.ts";

export type MemberRole = "engineer" | "approver" | "admin" | "superadmin";

export type StaffDraft = {
  full_name: string;
  phone: string;
  address: string;
  id_no: string;
  role_title: string;
  email: string;
  password: string;
  wantsLogin: boolean;
};

export type StaffRow = {
  id: string;
  worker_id: string | null;
  profile_id: string | null;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  id_no: string;
  role_title: string;
  has_login: boolean;
  app_role: MemberRole;
  can_quote: boolean;
  duties: Duty[];
  assignments: { project_id: string; member_role: MemberRole }[];
};

type WorkerIn = { id: string; full_name: string; phone: string | null; role_title: string | null; profile_id: string | null };
type ProfileIn = { id: string; email: string; full_name: string; app_role: MemberRole; can_quote: boolean; duties: Duty[]; assignments?: { project_id: string; member_role: MemberRole }[] };
type TermIn = { worker_id: string; id_no: string | null; address: string | null };

export function filterPeople<T extends { full_name: string; email?: string; phone?: string; id_no?: string; role_title?: string; address?: string }>(people: T[], query: string): T[] {
  const needle = foldSearch(query);
  if (!needle) return people;
  return people.filter((row) =>
    [row.full_name, row.email, row.phone, row.id_no, row.role_title, row.address]
      .filter(Boolean)
      .some((value) => foldSearch(String(value)).includes(needle)),
  );
}

export function parseStaffInput(body: {
  full_name?: unknown;
  phone?: unknown;
  address?: unknown;
  id_no?: unknown;
  role_title?: unknown;
  email?: unknown;
  password?: unknown;
}, options?: { passwordOptional?: boolean }): StaffDraft | { error: string } {
  const full_name = String(body.full_name || "").trim();
  const phone = String(body.phone || "").trim();
  const address = String(body.address || "").trim();
  const id_no = String(body.id_no || "").trim();
  const role_title = String(body.role_title || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!full_name) return { error: "Nhập họ tên." };
  if (email && !email.includes("@")) return { error: "Email không hợp lệ." };
  if (email && password.length < 6 && !options?.passwordOptional) return { error: "Có email thì nhập mật khẩu ít nhất 6 ký tự." };
  if (email && password && password.length < 6) return { error: "Mật khẩu cần ít nhất 6 ký tự." };
  if (!email && password) return { error: "Có mật khẩu thì nhập email hợp lệ." };
  return { full_name, phone, address, id_no, role_title, email, password, wantsLogin: Boolean(email) };
}

export function profilesWithoutWorker<T extends { id: string }>(
  profiles: T[],
  workers: { profile_id: string | null }[],
): T[] {
  const linked = new Set(workers.map((row) => row.profile_id).filter(Boolean) as string[]);
  return profiles.filter((row) => !linked.has(row.id));
}

export function mergeStaffRows(workers: WorkerIn[], profiles: ProfileIn[], terms: TermIn[], _assignments: unknown[] = []): StaffRow[] {
  const termOf = new Map(terms.map((row) => [row.worker_id, row]));
  const profileOf = new Map(profiles.map((row) => [row.id, row]));
  const linked = new Set(workers.map((row) => row.profile_id).filter(Boolean) as string[]);
  const rows: StaffRow[] = workers.map((worker) => {
    const profile = worker.profile_id ? profileOf.get(worker.profile_id) : undefined;
    const term = termOf.get(worker.id);
    return {
      id: worker.id,
      worker_id: worker.id,
      profile_id: worker.profile_id,
      full_name: worker.full_name || profile?.full_name || "",
      email: profile?.email || "",
      phone: worker.phone || "",
      address: term?.address || "",
      id_no: term?.id_no || "",
      role_title: worker.role_title || "",
      has_login: Boolean(profile),
      app_role: profile?.app_role || "engineer",
      can_quote: Boolean(profile?.can_quote),
      duties: profile?.duties || [],
      assignments: profile?.assignments || [],
    };
  });
  for (const profile of profiles) {
    if (linked.has(profile.id)) continue;
    rows.push({
      id: profile.id,
      worker_id: null,
      profile_id: profile.id,
      full_name: profile.full_name || profile.email,
      email: profile.email,
      phone: "",
      address: "",
      id_no: "",
      role_title: "",
      has_login: true,
      app_role: profile.app_role,
      can_quote: profile.can_quote,
      duties: profile.duties,
      assignments: profile.assignments || [],
    });
  }
  return rows.sort((a, b) => a.full_name.localeCompare(b.full_name, "vi"));
}

export function dutySummary(role: string, duties: readonly string[]): string {
  if (role === "superadmin") return "Superadmin";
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
