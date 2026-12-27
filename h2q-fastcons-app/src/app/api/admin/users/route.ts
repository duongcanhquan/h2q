import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import {
  asRole,
  authFailure,
  loadAccess,
  loadStaffDirectory,
  parseAssignments,
  replaceAssignments,
  requireHrDesk,
  saveDuties,
  saveStaffIdentity,
} from "@/lib/data/people";
import { cleanDuties } from "@/lib/construction/duties";
import { parseStaffInput } from "@/lib/construction/user-admin";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  const gate = await requireHrDesk();
  if (!gate.user || !gate.supabase) return gate.response;
  try {
    const directory = await loadStaffDirectory(gate.supabase);
    return NextResponse.json({ ...directory, me: gate.user.id, actor: gate.access.role });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được danh sách người dùng.", 400);
  }
}

export async function POST(request: Request) {
  const gate = await requireHrDesk();
  if (!gate.user || !gate.supabase) return gate.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const draft = parseStaffInput(body || {});
  if ("error" in draft) return jsonError(draft.error, 400);
  const role = asRole(body?.app_role) || "engineer";
  const actor = await loadAccess(gate.supabase, gate.user.id);
  if (role === "superadmin" && actor.role !== "superadmin") return jsonError("Chỉ superadmin mới tạo được tài khoản superadmin.", 403);
  if (role === "superadmin" && !draft.wantsLogin) return jsonError("Tài khoản superadmin cần email và mật khẩu.", 400);

  try {
    const directory = await loadStaffDirectory(gate.supabase);
    const assignments = parseAssignments(body?.assignments, new Set(directory.projects.map((row) => row.id)));
    if (typeof assignments === "string") return jsonError(assignments, 400);

    const inserted = await gate.supabase
      .from("workers")
      .insert({
        full_name: draft.full_name,
        phone: draft.phone || null,
        role_title: draft.role_title || null,
        kind: "ky_su",
      })
      .select("id")
      .single();
    let workerId = (inserted.data as { id: string } | null)?.id || "";
    if (inserted.error && /kind|schema cache|column/i.test(inserted.error.message)) {
      const retry = await gate.supabase
        .from("workers")
        .insert({
          full_name: draft.full_name,
          phone: draft.phone || null,
          role_title: draft.role_title || null,
        })
        .select("id")
        .single();
      if (retry.error || !retry.data) return jsonError(retry.error?.message || "Không lưu được nhân sự.", 400);
      workerId = (retry.data as { id: string }).id;
    } else if (inserted.error || !workerId) {
      return jsonError(inserted.error?.message || "Không lưu được nhân sự.", 400);
    }

    await saveStaffIdentity(gate.supabase, workerId, draft);

    let profileId: string | null = null;
    if (draft.wantsLogin) {
      const admin = createSupabaseAdmin();
      const created = await admin.auth.admin.createUser({
        email: draft.email,
        password: draft.password,
        email_confirm: true,
        user_metadata: { full_name: draft.full_name },
      });
      if (created.error || !created.data.user) {
        return jsonError(authFailure(created.error?.message || "Không tạo được tài khoản."), 400);
      }
      profileId = created.data.user.id;
      const profile = await gate.supabase
        .from("profiles")
        .update({ full_name: draft.full_name, email: draft.email, app_role: role })
        .eq("id", profileId);
      if (profile.error) return jsonError(profile.error.message, 400);
      await saveDuties(gate.supabase, profileId, role, role === "superadmin" ? [] : cleanDuties(body?.duties ?? ["thi_cong"]));
      await replaceAssignments(gate.supabase, profileId, assignments);
      const linked = await gate.supabase.from("workers").update({ profile_id: profileId }).eq("id", workerId);
      if (linked.error) return jsonError(linked.error.message, 400);
    }

    return NextResponse.json({ id: workerId, worker_id: workerId, profile_id: profileId, email: draft.email, full_name: draft.full_name });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tạo được người dùng.", 400);
  }
}
