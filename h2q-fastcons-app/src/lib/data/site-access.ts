import { canSeeRates, canSeeSiteWork, siteWorkOpen } from "@/lib/construction/rules";
import { jsonError, type Db } from "@/lib/data/field";
import { loadAccess } from "@/lib/data/people";

export async function siteWorkGate(
  supabase: Db,
  userId: string,
  project: { status?: string | null; gate?: string | null },
) {
  const access = await loadAccess(supabase, userId);
  if (!canSeeSiteWork({ role: access.role, duties: access.duties, status: project.status, gate: project.gate })) {
    return { access, denied: jsonError("Công trình chưa bắt đầu. Hạng mục chỉ mở khi công trình đã chạy.", 403) };
  }
  return { access, denied: null };
}

export async function ratesVisible(supabase: Db, userId: string) {
  const access = await loadAccess(supabase, userId);
  return canSeeRates(access.role, access.duties);
}

export function projectStarted(status?: string | null, gate?: string | null) {
  return siteWorkOpen(status, gate);
}

export async function denyHiddenSiteWork(
  supabase: Db,
  userId: string,
  projectId: string,
  known?: { status?: string | null; gate?: string | null },
) {
  if (known) {
    const gate = await siteWorkGate(supabase, userId, known);
    return gate.denied;
  }
  const found = await supabase.from("projects").select("status, gate").eq("id", projectId).maybeSingle();
  if (found.error) return jsonError(found.error.message, 400);
  if (!found.data) return jsonError("Không tìm thấy công trình.", 404);
  const gate = await siteWorkGate(supabase, userId, found.data as { status?: string | null; gate?: string | null });
  return gate.denied;
}
