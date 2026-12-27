import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import {
  adminCount,
  asRole,
  authFailure,
  loadAccess,
  loadStaffDirectory,
  parseAssignments,
  replaceAssignments,
  requireAdmin,
  requireHrDesk,
  saveDuties,
  saveStaffIdentity,
} from "@/lib/data/people";
import { cleanDuties } from "@/lib/construction/duties";
import { parseStaffInput } from "@/lib/construction/user-admin";
import type { ProfileRow } from "@/lib/supabase/database.types";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const gate = await requireHrDesk();
  if (!gate.user || !gate.supabase) return gate.response;
  const { id } = await params;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const identity = parseStaffInput(body || {}, { passwordOptional: true });
  if ("error" in identity) return jsonError(identity.error, 400);

  const password = String(body?.password || "");
  const role = asRole(body?.app_role) || "engineer";
  const actor = await loadAccess(gate.supabase, gate.user.id);

  try {
    const directory = await loadStaffDirectory(gate.supabase);
    const staff = directory.staff.find((row) => row.id === id || row.worker_id === id || row.profile_id === id);
    if (!staff) return jsonError("Không tìm thấy người dùng.", 404);
    if (actor.role !== "superadmin" && staff.profile_id === gate.user.id) return jsonError("Không tự sửa quyền của chính mình.", 403);
    if (actor.role !== "superadmin" && staff.app_role === "superadmin") return jsonError("Không sửa được tài khoản superadmin.", 403);
    if (actor.role !== "superadmin" && role === "superadmin") return jsonError("Chỉ superadmin mới gán được quyền superadmin.", 403);

    let workerId = staff.worker_id;
    if (!workerId) {
      const created = await gate.supabase
        .from("workers")
        .insert({ full_name: identity.full_name, phone: identity.phone || null, role_title: identity.role_title || null, profile_id: staff.profile_id })
        .select("id")
        .single();
      if (created.error || !created.data) return jsonError(created.error?.message || "Không lưu được nhân sự.", 400);
      workerId = (created.data as { id: string }).id;
    }
    await saveStaffIdentity(gate.supabase, workerId, identity);

    let profileId = staff.profile_id;
    if (!profileId && identity.email) {
      if (password.length < 6) return jsonError("Tạo đăng nhập cần mật khẩu ít nhất 6 ký tự.", 400);
      const admin = createSupabaseAdmin();
      const created = await admin.auth.admin.createUser({
        email: identity.email,
        password,
        email_confirm: true,
        user_metadata: { full_name: identity.full_name },
      });
      if (created.error || !created.data.user) return jsonError(authFailure(created.error?.message || "Không tạo được tài khoản."), 400);
      profileId = created.data.user.id;
      const linked = await gate.supabase.from("workers").update({ profile_id: profileId }).eq("id", workerId);
      if (linked.error) return jsonError(linked.error.message, 400);
    }

    if (profileId) {
      if (!identity.email.includes("@")) return jsonError("Nhập email hợp lệ.", 400);
      if (password && password.length < 6) return jsonError("Mật khẩu mới cần ít nhất 6 ký tự.", 400);
      const existing = await gate.supabase.from("profiles").select("id, app_role, email").eq("id", profileId).maybeSingle();
      if (existing.error) return jsonError(existing.error.message, 400);
      const row = existing.data as Pick<ProfileRow, "id" | "app_role" | "email"> | null;
      if (!row) return jsonError("Không tìm thấy người dùng.", 404);
      if (row.app_role === "superadmin" && role !== "superadmin" && (await adminCount(gate.supabase)) <= 1) {
        return jsonError("Phải còn ít nhất một superadmin.", 400);
      }
      const assignments = parseAssignments(body?.assignments, new Set(directory.projects.map((item) => item.id)));
      if (typeof assignments === "string") return jsonError(assignments, 400);

      const loginChange = Boolean(password) || identity.email !== String(row.email || "").trim().toLowerCase();
      if (loginChange) {
        const admin = createSupabaseAdmin();
        const authPatch: { email: string; password?: string; user_metadata: { full_name: string } } = {
          email: identity.email,
          user_metadata: { full_name: identity.full_name },
        };
        if (password) authPatch.password = password;
        const updatedAuth = await admin.auth.admin.updateUserById(profileId, authPatch);
        if (updatedAuth.error) return jsonError(authFailure(updatedAuth.error.message), 400);
      }

      const profile = await gate.supabase
        .from("profiles")
        .update({ email: identity.email, full_name: identity.full_name, app_role: role })
        .eq("id", profileId);
      if (profile.error) return jsonError(profile.error.message, 400);
      await saveDuties(gate.supabase, profileId, role, cleanDuties(body?.duties));
      await replaceAssignments(gate.supabase, profileId, assignments);
    }

    return NextResponse.json({ id: workerId, worker_id: workerId, profile_id: profileId, email: identity.email, full_name: identity.full_name });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được người dùng.", 400);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const gate = await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const { id } = await params;

  try {
    const directory = await loadStaffDirectory(gate.supabase);
    const staff = directory.staff.find((row) => row.id === id || row.worker_id === id || row.profile_id === id);
    const profileId = staff?.profile_id || id;
    if (profileId === gate.user.id) return jsonError("Không xóa chính tài khoản đang đăng nhập.", 400);

    const existing = await gate.supabase.from("profiles").select("app_role").eq("id", profileId).maybeSingle();
    if (existing.error) return jsonError(existing.error.message, 400);
    const row = existing.data as Pick<ProfileRow, "app_role"> | null;
    if (!row) return jsonError("Người này chưa có tài khoản để xóa.", 404);
    if (row.app_role === "superadmin" && (await adminCount(gate.supabase)) <= 1) {
      return jsonError("Phải còn ít nhất một superadmin.", 400);
    }

    const admin = createSupabaseAdmin();
    const removed = await admin.auth.admin.deleteUser(profileId);
    if (removed.error) return jsonError(authFailure(removed.error.message), 400);
    return NextResponse.json({ id: profileId, deleted: true });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không xóa được người dùng.", 400);
  }
}
