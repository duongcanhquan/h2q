import { jsonError, requireUser, type Db } from "@/lib/data/field";
import { accessDuties, cleanDuties, dutyLabel, dutiesFromRole, type Duty } from "@/lib/construction/duties";
import { mergeStaffRows, profilesWithoutWorker, type MemberRole } from "@/lib/construction/user-admin";
import type { MembershipRow, PayTermsRow, ProfileRow, ProjectRecord, WorkerRow } from "@/lib/supabase/database.types";

export const APP_ROLES = ["engineer", "approver", "admin", "superadmin"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export type AssignmentInput = { project_id: string; member_role: AppRole };

export async function requireAdmin() {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate;
  const { data, error } = await gate.supabase
    .from("profiles")
    .select("app_role")
    .eq("id", gate.user.id)
    .maybeSingle();
  if (error) {
    return { supabase: null, user: null, response: jsonError(error.message, 400) };
  }
  if ((data as Pick<ProfileRow, "app_role"> | null)?.app_role !== "superadmin") {
    return { supabase: null, user: null, response: jsonError("Chỉ superadmin mới được thao tác này.", 403) };
  }
  return gate;
}

export function asRole(value: unknown): AppRole | null {
  return APP_ROLES.includes(value as AppRole) ? (value as AppRole) : null;
}

export function authFailure(message: string) {
  const text = message.toLowerCase();
  if (text.includes("already") || text.includes("registered") || text.includes("exists")) {
    return "Email này đã có tài khoản.";
  }
  if (text.includes("password")) return "Mật khẩu cần ít nhất 6 ký tự.";
  if (text.includes("email")) return "Email không hợp lệ.";
  if (text.includes("foreign key") || text.includes("restrict")) {
    return "Không xóa được vì người này còn phiếu khối lượng hoặc nhật ký.";
  }
  return message;
}

const ACCESS_TTL_MS = 60_000;
const accessCache = new Map<string, { at: number; role: string; duties: Duty[] }>();
const scopeCache = new Map<string, { at: number; ids: Set<string> | null }>();

export async function assignedIds(supabase: Db, userId: string): Promise<Set<string> | null> {
  const hit = scopeCache.get(userId);
  if (hit && Date.now() - hit.at < ACCESS_TTL_MS) return hit.ids;
  const access = await loadAccess(supabase, userId);
  if (access.role === "superadmin") {
    scopeCache.set(userId, { at: Date.now(), ids: null });
    return null;
  }
  const mine = await supabase.from("project_members").select("project_id").eq("user_id", userId);
  if (mine.error) throw new Error(mine.error.message);
  const ids = new Set(((mine.data || []) as { project_id: string }[]).map((row) => row.project_id));
  scopeCache.set(userId, { at: Date.now(), ids });
  return ids;
}

export function seesProject(scope: Set<string> | null, projectId: string | null | undefined) {
  if (!scope) return true;
  if (!projectId) return true;
  return scope.has(projectId);
}

export async function loadAccess(supabase: Db, userId: string) {
  const hit = accessCache.get(userId);
  if (hit && Date.now() - hit.at < ACCESS_TTL_MS) return { role: hit.role, duties: hit.duties };
  const found = await supabase.from("profiles").select("app_role, can_quote, duties").eq("id", userId).maybeSingle();
  const row = found.error && /can_quote|duties|schema cache|column/i.test(found.error.message)
    ? await supabase.from("profiles").select("app_role, can_quote").eq("id", userId).maybeSingle()
    : found;
  if (row.error && /can_quote|schema cache|column/i.test(row.error.message)) {
    const roleOnly = await supabase.from("profiles").select("app_role").eq("id", userId).maybeSingle();
    if (roleOnly.error) throw new Error(roleOnly.error.message);
    const role = (roleOnly.data as { app_role?: string } | null)?.app_role || "engineer";
    const duties = accessDuties(role, null, false);
    accessCache.set(userId, { at: Date.now(), role, duties });
    return { role, duties };
  }
  if (row.error) throw new Error(row.error.message);
  const data = row.data as { app_role?: string; can_quote?: boolean; duties?: string[] | null } | null;
  const role = data?.app_role || "engineer";
  const duties = accessDuties(role, data?.duties, Boolean(data?.can_quote));
  accessCache.set(userId, { at: Date.now(), role, duties });
  return { role, duties };
}

export async function requireAnyDuty(duties: Duty[]) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate;
  try {
    const access = await loadAccess(gate.supabase, gate.user.id);
    const held = access.role === "superadmin" || duties.some((duty) => access.duties.includes(duty) || (duty === "ke_toan" && access.duties.includes("ke_toan_truong")));
    if (!held) {
      return { supabase: null, user: null, response: jsonError(`Bạn không có quyền ${duties.map(dutyLabel).join(" hoặc ")}.`, 403) };
    }
    return { ...gate, access };
  } catch (err) {
    return { supabase: null, user: null, response: jsonError(err instanceof Error ? err.message : "Không kiểm được quyền.", 400) };
  }
}

export function requireDuty(duty: Duty) {
  return requireAnyDuty([duty]);
}

export function requireHrDesk() {
  return requireDuty("nhan_su");
}

export async function requirePeopleDesk() {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate;
  try {
    const access = await loadAccess(gate.supabase, gate.user.id);
    if (access.role !== "superadmin" && !access.duties.includes("nhan_su") && !access.duties.includes("duyet_cong")) {
      return { supabase: null, user: null, response: jsonError("Chỉ superadmin, nhân sự hoặc người duyệt công mới vào phần này.", 403) };
    }
    return { ...gate, access };
  } catch (err) {
    return { supabase: null, user: null, response: jsonError(err instanceof Error ? err.message : "Không kiểm được quyền.", 400) };
  }
}

export async function saveQuoteFlag(supabase: Db, userId: string, enabled: boolean) {
  const saved = await supabase.from("profiles").update({ can_quote: enabled }).eq("id", userId);
  if (saved.error && /can_quote|schema cache|column/i.test(saved.error.message)) return;
  if (saved.error) throw new Error(saved.error.message);
}

export async function adminCount(supabase: Db) {
  const { count, error } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("app_role", "superadmin");
  if (error) throw new Error(error.message);
  return count || 0;
}

export async function saveDuties(supabase: Db, userId: string, role: string, duties: Duty[]) {
  const next = role === "superadmin" ? dutiesFromRole("superadmin", true) : cleanDuties(duties);
  const saved = await supabase.from("profiles").update({ duties: next, can_quote: next.includes("bao_gia") }).eq("id", userId);
  if (saved.error && /duties|schema cache|column/i.test(saved.error.message)) {
    await saveQuoteFlag(supabase, userId, next.includes("bao_gia"));
    return;
  }
  if (saved.error) throw new Error(saved.error.message);
}

export async function loadDirectory(supabase: Db) {
  const listed = await supabase.from("profiles").select("id, email, full_name, app_role, can_quote, duties").order("full_name");
  const profiles = listed.error && /can_quote|duties|schema cache|column/i.test(listed.error.message)
    ? await supabase.from("profiles").select("id, email, full_name, app_role, can_quote").order("full_name")
    : listed;
  const resolved = profiles.error && /can_quote|schema cache|column/i.test(profiles.error.message)
    ? await supabase.from("profiles").select("id, email, full_name, app_role").order("full_name")
    : profiles;
  const [members, projects] = await Promise.all([
    supabase.from("project_members").select("project_id, user_id, member_role"),
    supabase.from("projects").select("id, code, name").order("code"),
  ]);
  if (resolved.error) throw new Error(resolved.error.message);
  if (members.error) throw new Error(members.error.message);
  if (projects.error) throw new Error(projects.error.message);

  const byUser = new Map<string, AssignmentInput[]>();
  for (const row of (members.data || []) as MembershipRow[]) {
    const role = asRole(row.member_role);
    if (!role) continue;
    const list = byUser.get(row.user_id) || [];
    list.push({ project_id: row.project_id, member_role: role });
    byUser.set(row.user_id, list);
  }

  const users = ((resolved.data || []) as Pick<ProfileRow, "id" | "email" | "full_name" | "app_role" | "can_quote" | "duties">[]).map(
    (row) => {
      const role = asRole(row.app_role) || "engineer";
      const duties = accessDuties(role, row.duties, Boolean("can_quote" in row && row.can_quote));
      return {
        id: row.id,
        email: row.email || "",
        full_name: row.full_name || row.email || "",
        app_role: role,
        can_quote: duties.includes("bao_gia"),
        duties,
        assignments: byUser.get(row.id) || [],
      };
    },
  );

  return {
    users,
    projects: ((projects.data || []) as Pick<ProjectRecord, "id" | "code" | "name">[]).map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
    })),
  };
}

async function insertMissingWorkers(supabase: Db, profiles: { id: string; full_name: string; email: string }[]) {
  if (!profiles.length) return;
  const payload = profiles.map((profile) => ({
    full_name: profile.full_name || profile.email || "Người dùng",
    role_title: null as string | null,
    profile_id: profile.id,
    kind: "ky_su",
  }));
  const inserted = await supabase.from("workers").insert(payload);
  if (inserted.error && /kind|schema cache|column/i.test(inserted.error.message)) {
    await supabase.from("workers").insert(payload.map(({ kind: _kind, ...rest }) => rest));
  }
}

export async function loadStaffDirectory(supabase: Db) {
  const [directory, workerRes, terms] = await Promise.all([
    loadDirectory(supabase),
    supabase.from("workers").select("id, full_name, phone, role_title, profile_id").order("full_name"),
    supabase.from("pay_terms").select("worker_id, id_no, address"),
  ]);
  if (workerRes.error) throw new Error(workerRes.error.message);
  let workerRows = (workerRes.data || []) as Pick<WorkerRow, "id" | "full_name" | "phone" | "role_title" | "profile_id">[];
  const missing = profilesWithoutWorker(
    directory.users,
    workerRows.map((row) => ({ profile_id: row.profile_id })),
  );
  if (missing.length) {
    await insertMissingWorkers(supabase, missing);
    const again = await supabase.from("workers").select("id, full_name, phone, role_title, profile_id").order("full_name");
    if (again.error) throw new Error(again.error.message);
    workerRows = (again.data || []) as Pick<WorkerRow, "id" | "full_name" | "phone" | "role_title" | "profile_id">[];
  }
  const termRows = terms.error && /address|schema cache|column/i.test(terms.error.message)
    ? await supabase.from("pay_terms").select("worker_id, id_no")
    : terms;
  if (termRows.error && !/pay_terms|schema cache|does not exist/i.test(termRows.error.message)) {
    throw new Error(termRows.error.message);
  }
  const staff = mergeStaffRows(
    workerRows.map((row) => ({
      id: row.id,
      full_name: row.full_name,
      phone: row.phone,
      role_title: row.role_title,
      profile_id: row.profile_id,
    })),
    directory.users.map((row) => ({
      ...row,
      app_role: row.app_role as MemberRole,
    })),
    ((termRows.data || []) as Pick<PayTermsRow, "worker_id" | "id_no" | "address">[]).map((row) => ({
      worker_id: row.worker_id,
      id_no: row.id_no,
      address: row.address || null,
    })),
  );
  return { ...directory, staff };
}

export async function saveStaffIdentity(
  supabase: Db,
  workerId: string,
  input: { full_name: string; phone: string; role_title: string; id_no: string; address: string },
) {
  const worker = await supabase
    .from("workers")
    .update({
      full_name: input.full_name,
      phone: input.phone || null,
      role_title: input.role_title || null,
    })
    .eq("id", workerId);
  if (worker.error) throw new Error(worker.error.message);
  const existing = await supabase.from("pay_terms").select("worker_id").eq("worker_id", workerId).maybeSingle();
  if (existing.error && !/pay_terms|schema cache|does not exist/i.test(existing.error.message)) {
    throw new Error(existing.error.message);
  }
  if (existing.data) {
    const saved = await supabase.from("pay_terms").update({ id_no: input.id_no || null, address: input.address || null }).eq("worker_id", workerId);
    if (saved.error && /address|schema cache|column/i.test(saved.error.message)) {
      const plain = await supabase.from("pay_terms").update({ id_no: input.id_no || null }).eq("worker_id", workerId);
      if (plain.error) throw new Error(plain.error.message);
      return;
    }
    if (saved.error) throw new Error(saved.error.message);
    return;
  }
  const inserted = await supabase.from("pay_terms").insert({
    worker_id: workerId,
    id_no: input.id_no || null,
    address: input.address || null,
  });
  if (inserted.error && /address|schema cache|column/i.test(inserted.error.message)) {
    const plain = await supabase.from("pay_terms").insert({ worker_id: workerId, id_no: input.id_no || null });
    if (plain.error && !/pay_terms|schema cache|does not exist/i.test(plain.error.message)) throw new Error(plain.error.message);
    return;
  }
  if (inserted.error && !/pay_terms|schema cache|does not exist/i.test(inserted.error.message)) {
    throw new Error(inserted.error.message);
  }
}

export function parseAssignments(value: unknown, projectIds: Set<string>): AssignmentInput[] | string {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: AssignmentInput[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return "Phân công không hợp lệ.";
    const projectId = String((item as { project_id?: unknown }).project_id || "");
    const role = asRole((item as { member_role?: unknown }).member_role);
    if (!projectIds.has(projectId) || !role) return "Công trình hoặc vai trò phân công không hợp lệ.";
    if (seen.has(projectId)) continue;
    seen.add(projectId);
    result.push({ project_id: projectId, member_role: role });
  }
  return result;
}

export async function replaceAssignments(supabase: Db, userId: string, next: AssignmentInput[]) {
  const current = await supabase.from("project_members").select("project_id").eq("user_id", userId);
  if (current.error) throw new Error(current.error.message);
  const keep = new Set(next.map((row) => row.project_id));
  const remove = ((current.data || []) as Pick<MembershipRow, "project_id">[])
    .map((row) => row.project_id)
    .filter((id) => !keep.has(id));
  if (remove.length) {
    const deleted = await supabase.from("project_members").delete().eq("user_id", userId).in("project_id", remove);
    if (deleted.error) throw new Error(deleted.error.message);
  }
  if (!next.length) return;
  const saved = await supabase.from("project_members").upsert(
    next.map((row) => ({ project_id: row.project_id, user_id: userId, member_role: row.member_role })),
    { onConflict: "project_id,user_id" },
  );
  if (saved.error) throw new Error(saved.error.message);
}
