import { NextResponse } from "next/server";
import { isCalendarDay } from "@/lib/construction/rules";
import { jsonError, requireUser } from "@/lib/data/field";
import { assignedIds, loadAccess, requireAdmin } from "@/lib/data/people";
import type { ProjectRecord } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

function text(value: unknown) {
  const trimmed = String(value ?? "").trim();
  return trimmed || null;
}

export async function PATCH(request: Request, { params }: Params) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const name = String(body?.name || "").trim();
  const nextCode = String(body?.code || code).trim();
  if (!name || !nextCode) return jsonError("Nhập mã và tên công trình.", 400);
  const current = await gate.supabase.from("projects").select("id").eq("code", code).maybeSingle();
  if (current.error) return jsonError(current.error.message, 400);
  if (!current.data) return jsonError("Không tìm thấy công trình.", 404);
  const projectId = (current.data as { id: string }).id;
  const access = await loadAccess(gate.supabase, gate.user.id);
  const member = await gate.supabase.from("project_members").select("member_role").eq("project_id", projectId).eq("user_id", gate.user.id).maybeSingle();
  if (member.error) return jsonError(member.error.message, 400);
  const siteManager = (member.data as { member_role?: string } | null)?.member_role === "admin";
  const office = access.role === "admin" || access.duties.includes("quan_ly");
  if (!office && !siteManager) return jsonError("Bạn không được sửa công trình này.", 403);
  if (!siteManager) {
    const scope = await assignedIds(gate.supabase, gate.user.id);
    if (scope && !scope.has(projectId)) return jsonError("Bạn không được sửa công trình này.", 403);
  }

  const start = text(body?.expected_start_date);
  const end = text(body?.expected_end_date);
  let customerId = text(body?.customer_id);
  let customerName = text(body?.customer);
  const newCustomer = String(body?.new_customer_name || "").trim();
  if (newCustomer) {
    const existing = await gate.supabase.from("customers").select("id, name");
    if (existing.error && !/customers|schema cache|does not exist/i.test(existing.error.message)) return jsonError(existing.error.message, 400);
    const found = ((existing.data || []) as { id: string; name: string }[]).find((row) => row.name.toLocaleLowerCase("vi") === newCustomer.toLocaleLowerCase("vi"));
    if (found) {
      customerId = found.id;
      customerName = found.name;
    } else if (!existing.error) {
      const created = await gate.supabase.from("customers").insert({ name: newCustomer }).select("id, name").single();
      if (created.error) return jsonError(created.error.message, 400);
      const savedCustomer = created.data as { id: string; name: string };
      customerId = savedCustomer.id;
      customerName = savedCustomer.name;
    }
  }
  if (start && !isCalendarDay(start)) return jsonError("Ngày bắt đầu không hợp lệ.", 400);
  if (end && !isCalendarDay(end)) return jsonError("Ngày kết thúc không hợp lệ.", 400);
  if (start && end && end < start) return jsonError("Ngày kết thúc không trước ngày bắt đầu.", 400);
  const patch = {
    code: nextCode,
    name,
    status: text(body?.status) || "Open",
    company: text(body?.company),
    customer: customerName,
    customer_id: customerId,
    site_address: text(body?.site_address) || "",
    expected_start_date: start,
    expected_end_date: end,
  };
  let updated = await gate.supabase.from("projects").update(patch).eq("code", code).select("code").maybeSingle();
  if (updated.error && /customer_id|site_address|column|schema cache/i.test(updated.error.message)) {
    const { customer_id: _customer, site_address: _address, ...basic } = patch;
    updated = await gate.supabase.from("projects").update(basic).eq("code", code).select("code").maybeSingle();
  }
  if (updated.error) {
    const message = updated.error.message.includes("duplicate") ? "Mã công trình đã tồn tại." : updated.error.message;
    return jsonError(message, 400);
  }
  if (!updated.data) return jsonError("Không tìm thấy công trình.", 404);
  return NextResponse.json({ code: (updated.data as Pick<ProjectRecord, "code">).code });
}

export async function DELETE(_request: Request, { params }: Params) {
  const gate = await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  const found = await gate.supabase.from("projects").select("id").eq("code", code).maybeSingle();
  if (found.error) return jsonError(found.error.message, 400);
  const row = found.data as { id: string } | null;
  if (!row) return jsonError("Không tìm thấy công trình.", 404);
  await gate.supabase.from("surveys").update({ project_id: null }).eq("project_id", row.id);
  const removed = await gate.supabase.from("projects").delete().eq("id", row.id);
  if (removed.error) {
    const blocked = /restrict|foreign key|violates/i.test(removed.error.message);
    return jsonError(blocked ? "Công trình còn sổ quỹ hoặc phiếu kho nên chưa xóa được." : removed.error.message, 400);
  }
  return NextResponse.json({ code, deleted: true });
}

export async function GET(_request: Request, { params }: Params) {
  const gate = await requireUser();
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  const { data, error } = await gate.supabase.from("projects").select("*").eq("code", code).maybeSingle();
  if (error) return jsonError(error.message, 400);
  if (!data) return jsonError("Không tìm thấy công trình.", 404);
  const scope = await assignedIds(gate.supabase, gate.user.id);
  if (scope && !scope.has((data as { id: string }).id)) return jsonError("Không tìm thấy công trình.", 404);
  return NextResponse.json(data);
}
