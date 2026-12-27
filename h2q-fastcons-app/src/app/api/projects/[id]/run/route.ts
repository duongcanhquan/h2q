import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { loadAccess, requireDuty } from "@/lib/data/people";
import { canStartRun, estimateWorkItems, todayInHoChiMinh } from "@/lib/construction/rules";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

function text(value: unknown) {
  return String(value ?? "").trim();
}

export async function POST(request: Request, { params }: Params) {
  const gate = await requireDuty("quan_ly");
  if (!gate.user || !gate.supabase) return gate.response;
  const code = decodeURIComponent((await params).id);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const action = text(body?.action);
  const found = await gate.supabase
    .from("projects")
    .select("id, status, expected_start_date, expected_end_date")
    .eq("code", code)
    .maybeSingle();
  if (found.error) return jsonError(found.error.message, 400);
  const project = found.data as { id: string; status: string; expected_start_date: string | null; expected_end_date: string | null } | null;
  if (!project) return jsonError("Không tìm thấy công trình.", 404);
  const status = (project.status || "").toLowerCase();

  if (action === "start") {
    const tasks = await gate.supabase.from("tasks").select("id, is_group").eq("project_id", project.id);
    const plain = tasks.error ? await gate.supabase.from("tasks").select("id").eq("project_id", project.id) : tasks;
    if (plain.error) return jsonError(plain.error.message, 400);
    const heads = ((plain.data || []) as { is_group?: boolean }[]).filter((task) => !task.is_group).length;
    const blocked = canStartRun({
      start: text(body?.expected_start_date),
      end: text(body?.expected_end_date),
      heads,
    });
    if (blocked) return jsonError(blocked, 400);
    const dates = {
      status: "Open",
      expected_start_date: text(body?.expected_start_date),
      expected_end_date: text(body?.expected_end_date),
    };
    let updated = await gate.supabase
      .from("projects")
      .update({ ...dates, gate: "da_valid", validated_on: todayInHoChiMinh() })
      .eq("id", project.id);
    if (updated.error && /column|schema cache/i.test(updated.error.message)) {
      updated = await gate.supabase.from("projects").update(dates).eq("id", project.id);
    }
    if (updated.error) return jsonError(updated.error.message, 400);
    const survey = await gate.supabase.from("surveys").select("id").eq("project_id", project.id).maybeSingle();
    if (!survey.error && survey.data) {
      const assignees = await gate.supabase.from("survey_assignees").select("user_id").eq("survey_id", (survey.data as { id: string }).id);
      for (const row of (assignees.data || []) as { user_id: string }[]) {
        await gate.supabase.from("project_members").upsert({
          project_id: project.id,
          user_id: row.user_id,
          member_role: "engineer",
        }, { onConflict: "project_id,user_id" });
      }
    }
    return NextResponse.json({ code, status: "Open" });
  }

  if (action === "pause") {
    if (status.includes("prepar") || status.includes("complet")) return jsonError("Công trình chưa chạy.", 400);
    if (status.includes("hold")) return jsonError("Công trình đang tạm dừng.", 400);
    const updated = await gate.supabase.from("projects").update({ status: "On Hold" }).eq("id", project.id);
    if (updated.error) return jsonError(updated.error.message, 400);
    return NextResponse.json({ code, status: "On Hold" });
  }

  if (action === "resume") {
    if (!status.includes("hold")) return jsonError("Công trình không đang tạm dừng.", 400);
    const start = (project.expected_start_date || "").slice(0, 10);
    const end = (project.expected_end_date || "").slice(0, 10);
    const blocked = canStartRun({ start, end, heads: 1 });
    if (blocked.startsWith("Cần ngày")) return jsonError(blocked, 400);
    const updated = await gate.supabase.from("projects").update({ status: "Open" }).eq("id", project.id);
    if (updated.error) return jsonError(updated.error.message, 400);
    return NextResponse.json({ code, status: "Open" });
  }

  if (action === "heads") {
    const access = await loadAccess(gate.supabase, gate.user.id);
    if (access.role !== "superadmin") return jsonError("Chỉ admin thêm hạng mục.", 403);
    const items = await gate.supabase.from("boq_items").select("code, description").eq("project_id", project.id);
    if (items.error) return jsonError(items.error.message, 400);
    const wanted = estimateWorkItems((items.data || []) as { code: string; description: string }[]);
    if (!wanted.length) return jsonError("Chưa có dòng dự toán để lấy thành hạng mục.", 400);
    const current = await gate.supabase.from("tasks").select("code, subject").eq("project_id", project.id);
    if (current.error) return jsonError(current.error.message, 400);
    const rows = (current.data || []) as { code: string | null; subject: string | null }[];
    const names = new Set(rows.map((row) => (row.subject || "").trim().toLocaleLowerCase("vi")));
    const fresh = wanted.filter((line) => !names.has(line.description.trim().toLocaleLowerCase("vi")));
    let next = rows.reduce((max, row) => {
      const match = /^HM-(\d+)$/.exec(row.code || "");
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0);
    if (fresh.length) {
      const inserted = await gate.supabase.from("tasks").insert(fresh.map((line) => {
        next += 1;
        return {
          project_id: project.id,
          code: `HM-${String(next).padStart(2, "0")}`,
          subject: line.description.trim(),
          status: "Open",
        };
      }));
      if (inserted.error) return jsonError(inserted.error.message, 400);
    }
    return NextResponse.json({ code, added: fresh.length });
  }

  if (action === "finish") {
    const updated = await gate.supabase.from("projects").update({ status: "Completed" }).eq("id", project.id);
    if (updated.error) return jsonError(updated.error.message, 400);
    return NextResponse.json({ code, status: "Completed" });
  }

  return jsonError("Việc không hợp lệ.", 400);
}
