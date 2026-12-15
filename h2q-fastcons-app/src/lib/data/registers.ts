import { jsonError, requireUser, type Db } from "@/lib/data/field";
import { assignedIds, requireAdmin, requireDuty } from "@/lib/data/people";
import type { ProjectRecord } from "@/lib/supabase/database.types";

export async function projectByCode(supabase: Db, code: string, userId: string) {
  const { data, error } = await supabase.from("projects").select("id, code, name").eq("code", code).maybeSingle();
  if (error) throw new Error(error.message);
  const project = data as Pick<ProjectRecord, "id" | "code" | "name"> | null;
  if (!project) return null;
  const scope = await assignedIds(supabase, userId);
  if (scope && !scope.has(project.id)) return null;
  return project;
}

export async function officeRead() {
  return requireUser();
}

export async function officeWrite() {
  return requireDuty("quan_ly");
}

export { requireAdmin };

export function fail(err: unknown, fallback: string) {
  return jsonError(err instanceof Error ? err.message : fallback, 400);
}
