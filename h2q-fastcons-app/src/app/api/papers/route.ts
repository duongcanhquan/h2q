import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { assignedIds, requireAnyDuty } from "@/lib/data/people";
import {
  canEditGate,
  canEditPersonPapers,
  canSeePapers,
  dayTaskIds,
  fillMissingIds,
  papersProjectCode,
  isMachinePaperKind,
  isPersonPaperKind,
  isProjectPaperKind,
  inferPaperKind,
  keepPaperFile,
  paperKindLabel,
  paperStatus,
  pickPaperForKind,
  presentWorkerIds,
  TRACKED_MACHINE_KINDS,
  TRACKED_PERSON_KINDS,
} from "@/lib/construction/papers";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import type { Db } from "@/lib/data/field";

export const runtime = "nodejs";

type Paper = {
  id: string;
  ownerId: string;
  kind: string;
  title: string;
  paperNo: string;
  issuedOn: string;
  expiresOn: string;
  fileUrl: string;
  note: string;
};

function missingSql(message: string) {
  return /schema cache|does not exist|machine_papers|project_papers|gate_people|gate_machines|day_vehicles/i.test(message);
}

function paperOut(row: {
  id: string;
  kind?: string | null;
  title: string;
  paper_no?: string | null;
  issued_on: string | null;
  expires_on: string | null;
  file_url?: string | null;
  note: string | null;
}, ownerId: string): Paper {
  return {
    id: row.id,
    ownerId,
    kind: inferPaperKind(row.kind, row.title),
    title: row.title,
    paperNo: row.paper_no || "",
    issuedOn: row.issued_on || "",
    expiresOn: row.expires_on || "",
    fileUrl: row.file_url || "",
    note: row.note || "",
  };
}

async function projectList(supabase: Db, userId: string, role: string, duties: readonly string[]) {
  const listed = await supabase.from("projects").select("id, code, name, status").order("name");
  if (listed.error) throw new Error(listed.error.message);
  const rows = (listed.data || []) as { id: string; code: string; name: string; status: string }[];
  if (role === "superadmin" || duties.includes("an_toan") || duties.includes("nhan_su")) return rows;
  const scope = await assignedIds(supabase, userId);
  return rows.filter((row) => !scope || scope.has(row.id));
}

async function findProject(supabase: Db, code: string, userId: string, role: string, duties: readonly string[]) {
  const rows = await projectList(supabase, userId, role, duties);
  return rows.find((row) => row.code === code) || null;
}

export async function GET(request: Request) {
  const gate = await requireAnyDuty(["an_toan", "nhan_su", "quan_ly"]);
  if (!gate.user || !gate.supabase) return gate.response;
  if (!canSeePapers(gate.access.role, gate.access.duties)) return jsonError("Bạn không xem được hồ sơ vào cổng.", 403);
  const url = new URL(request.url);
  const asked = url.searchParams.get("project") || "";
  const date = (url.searchParams.get("date") || todayInHoChiMinh()).slice(0, 10);
  try {
    const projects = await projectList(gate.supabase, gate.user.id, gate.access.role, gate.access.duties);
    const access = {
      canEditPerson: canEditPersonPapers(gate.access.role, gate.access.duties),
      canEditGate: canEditGate(gate.access.role, gate.access.duties),
    };
    const code = papersProjectCode(asked, projects);
    if (!code) return NextResponse.json({ projects, date, ...access });
    const project = projects.find((row) => row.code === code);
    if (!project) return jsonError("Không tìm thấy công trình.", 404);
    const today = todayInHoChiMinh();
    const [staff, machines, workers, equipment, projectPapers, gatePeople, gateMachines, attendance, diaries, tasks, dayVehicles] = await Promise.all([
      gate.supabase.from("project_staff").select("worker_id").eq("project_id", project.id),
      gate.supabase.from("equipment").select("id, code, name, kind, status, project_id").eq("project_id", project.id),
      gate.supabase.from("workers").select("id, full_name, role_title").order("full_name"),
      gate.supabase.from("equipment").select("id, code, name, kind, status, project_id").order("code"),
      gate.supabase.from("project_papers").select("id, project_id, kind, title, paper_no, issued_on, expires_on, file_url, note").eq("project_id", project.id),
      gate.supabase.from("gate_people").select("worker_id").eq("project_id", project.id),
      gate.supabase.from("gate_machines").select("equipment_id").eq("project_id", project.id),
      gate.supabase.from("attendance").select("worker_id, status").eq("project_id", project.id).eq("work_date", date),
      gate.supabase.from("diaries").select("task_id").eq("project_id", project.id).eq("diary_date", date),
      gate.supabase.from("tasks").select("id, code, subject, status, actual_end, is_group").eq("project_id", project.id).order("code"),
      gate.supabase.from("day_vehicles").select("id, equipment_id").eq("project_id", project.id).eq("work_date", date),
    ]);
    const gateMachineIdsEarly = gateMachines.error
      ? ((machines.data || []) as { id: string }[]).map((row) => row.id)
      : ((gateMachines.data || []) as { equipment_id: string }[]).map((row) => row.equipment_id);
    const paperMachineIds = [...new Set([
      ...gateMachineIdsEarly,
      ...((machines.data || []) as { id: string }[]).map((row) => row.id),
      ...((dayVehicles.data || []) as { equipment_id: string }[]).map((row) => row.equipment_id),
    ])];
    const machinePapers = paperMachineIds.length
      ? await gate.supabase.from("machine_papers").select("id, equipment_id, kind, title, paper_no, issued_on, expires_on, file_url, note").in("equipment_id", paperMachineIds)
      : { data: [], error: null };
    const sqlMissing = [machinePapers, projectPapers, gatePeople, gateMachines, dayVehicles].some((row) => row.error && missingSql(row.error.message));
    const staffIdsEarly = ((staff.data || []) as { worker_id: string }[]).map((row) => row.worker_id);
    const gateIdsEarly = gatePeople.error ? staffIdsEarly : ((gatePeople.data || []) as { worker_id: string }[]).map((row) => row.worker_id);
    const presentEarly = presentWorkerIds(((attendance.data || []) as { worker_id: string; status: string }[]).map((row) => ({ workerId: row.worker_id, status: row.status })));
    const paperOwners = [...new Set([...gateIdsEarly, ...presentEarly])];
    const personPapers = paperOwners.length
      ? await gate.supabase.from("worker_safety").select("id, worker_id, title, issued_on, expires_on, note, kind, paper_no, file_url").in("worker_id", paperOwners)
      : { data: [], error: null };
    const personPaperLoad = personPapers.error && /kind|paper_no|file_url|schema cache|column/i.test(personPapers.error.message)
      ? await gate.supabase.from("worker_safety").select("id, worker_id, title, issued_on, expires_on, note").in("worker_id", paperOwners)
      : personPapers;
    if (personPaperLoad.error && !missingSql(personPaperLoad.error.message)) {
      return jsonError(personPaperLoad.error.message, 400);
    }
    const workerRows = (workers.data || []) as { id: string; full_name: string; role_title: string | null }[];
    const workerOf = new Map(workerRows.map((row) => [row.id, row]));
    const equipmentRows = (equipment.data || []) as { id: string; code: string; name: string; kind: string | null; status: string; project_id: string | null }[];
    const equipmentOf = new Map(equipmentRows.map((row) => [row.id, row]));
    const staffIds = ((staff.data || []) as { worker_id: string }[]).map((row) => row.worker_id);
    const gatePersonIds = gatePeople.error ? staffIds : ((gatePeople.data || []) as { worker_id: string }[]).map((row) => row.worker_id);
    const gateMachineIds = gateMachines.error
      ? ((machines.data || []) as { id: string }[]).map((row) => row.id)
      : ((gateMachines.data || []) as { equipment_id: string }[]).map((row) => row.equipment_id);
    const personPaperRows = personPaperLoad.error ? [] : ((personPaperLoad.data || []) as {
      id: string; worker_id: string; title: string; issued_on: string | null; expires_on: string | null; note: string | null; kind?: string | null; paper_no?: string | null; file_url?: string | null;
    }[]);
    const machinePaperRows = machinePapers.error ? [] : ((machinePapers.data || []) as {
      id: string; equipment_id: string; kind: string; title: string; paper_no: string | null; issued_on: string | null; expires_on: string | null; file_url: string | null; note: string | null;
    }[]);
    const present = presentWorkerIds(((attendance.data || []) as { worker_id: string; status: string }[]).map((row) => ({ workerId: row.worker_id, status: row.status })));
    const visibleOwners = new Set([...gatePersonIds, ...gateMachineIds, project.id, ...present]);
    const papers = [
      ...personPaperRows.map((row) => paperOut(row, row.worker_id)),
      ...machinePaperRows.map((row) => paperOut(row, row.equipment_id)),
      ...((projectPapers.data || []) as { id: string; project_id: string; kind: string; title: string; paper_no: string | null; issued_on: string | null; expires_on: string | null; file_url: string | null; note: string | null }[]).map((row) => paperOut(row, row.project_id)),
    ].filter((paper) => visibleOwners.has(paper.ownerId));
    const people = gatePersonIds.map((id) => {
      const worker = workerOf.get(id);
      const owned = personPaperRows.filter((row) => row.worker_id === id);
      const tracks = TRACKED_PERSON_KINDS.map((kind) => {
        const paper = pickPaperForKind(owned, kind);
        return { kind, status: paperStatus(paper ? { number: paper.paper_no, fileUrl: paper.file_url, expiresOn: paper.expires_on } : null, today) };
      });
      return { id, name: worker?.full_name || "Người", role: worker?.role_title || "", tracks };
    });
    const machineList = gateMachineIds.map((id) => {
      const item = equipmentOf.get(id);
      const owned = machinePaperRows.filter((row) => row.equipment_id === id);
      const tracks = TRACKED_MACHINE_KINDS.map((kind) => {
        const paper = pickPaperForKind(owned, kind);
        return { kind, status: paperStatus(paper ? { number: paper.paper_no, fileUrl: paper.file_url, expiresOn: paper.expires_on } : null, today) };
      });
      return { id, code: item?.code || "", name: item?.name || "Máy", tracks };
    });
    const diaryIds = [...new Set(((diaries.data || []) as { task_id: string | null }[]).map((row) => row.task_id).filter(Boolean))] as string[];
    const openIds = ((tasks.data || []) as { id: string; status: string; actual_end: string | null; is_group: boolean }[])
      .filter((row) => !row.is_group && !row.actual_end && row.status !== "Completed" && row.status !== "Closed")
      .map((row) => row.id);
    const taskIds = dayTaskIds(diaryIds, openIds);
    const taskOf = new Map(((tasks.data || []) as { id: string; code: string; subject: string }[]).map((row) => [row.id, row]));
    return NextResponse.json({
      projects,
      project,
      date,
      sqlMissing,
      people,
      machines: machineList,
      allPeople: workerRows.map((row) => ({ id: row.id, name: row.full_name })),
      allMachines: equipmentRows.map((row) => ({ id: row.id, code: row.code, name: row.name })),
      papers,
      gatePeople: gatePersonIds,
      gateMachines: gateMachineIds,
      dayPeople: present.map((id) => ({ id, name: workerOf.get(id)?.full_name || "Người" })),
      dayTasks: taskIds.map((id) => ({ id, code: taskOf.get(id)?.code || "", subject: taskOf.get(id)?.subject || "" })),
      dayVehicles: ((dayVehicles.data || []) as { id: string; equipment_id: string }[]).map((row) => ({
        id: row.id,
        equipmentId: row.equipment_id,
        name: equipmentOf.get(row.equipment_id)?.name || "Xe",
        code: equipmentOf.get(row.equipment_id)?.code || "",
      })),
      ...access,
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được hồ sơ vào cổng.", 400);
  }
}

export async function POST(request: Request) {
  const gate = await requireAnyDuty(["an_toan", "nhan_su", "quan_ly"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const kind = String(body?.kind || "");
  const code = String(body?.project || "");
  const editPerson = canEditPersonPapers(gate.access.role, gate.access.duties);
  const editGate = canEditGate(gate.access.role, gate.access.duties);
  try {
    if (kind === "person_paper" || kind === "person_paper_remove" || kind === "person_paper_file") {
      if (!editPerson) return jsonError("Nhân sự hoặc admin hiện trường mới sửa giấy người.", 403);
      if (kind === "person_paper_remove") {
        const removed = await gate.supabase.from("worker_safety").delete().eq("id", String(body?.id || ""));
        if (removed.error) return jsonError(removed.error.message, 400);
        return NextResponse.json({ id: body?.id });
      }
      if (kind === "person_paper_file") {
        const fileUrl = String(body?.file_url || "").trim();
        if (!body?.id || !fileUrl) return jsonError("Chọn giấy và tệp.", 400);
        const saved = await gate.supabase.from("worker_safety").update({ file_url: fileUrl }).eq("id", String(body.id));
        if (saved.error) return jsonError(/file_url|schema cache|column/i.test(saved.error.message) ? "Chưa chạy file SQL hồ sơ vào cổng." : saved.error.message, 400);
        return NextResponse.json({ id: body.id });
      }
      const workerId = String(body?.worker_id || "");
      const paperKind = String(body?.paper_kind || "");
      if (!workerId || !isPersonPaperKind(paperKind)) return jsonError("Chọn người và loại giấy.", 400);
      const saved = await saveOwnedPaper(gate.supabase, "worker_safety", workerId, paperKind, body);
      if (saved.error) return jsonError(missingSql(saved.error) || /kind|paper_no|file_url/i.test(saved.error) ? "Chưa chạy file SQL hồ sơ vào cổng." : saved.error, 400);
      return NextResponse.json({ id: saved.id });
    }
    if (!editGate) return jsonError("Admin hiện trường và an toàn mới sửa danh sách vào cổng.", 403);
    const project = code ? await findProject(gate.supabase, code, gate.user.id, gate.access.role, gate.access.duties) : null;
    if (!project) return jsonError("Chọn công trình.", 400);
    if (kind === "fill_gate") {
      const [staff, machines, havePeople, haveMachines] = await Promise.all([
        gate.supabase.from("project_staff").select("worker_id").eq("project_id", project.id),
        gate.supabase.from("equipment").select("id").eq("project_id", project.id),
        gate.supabase.from("gate_people").select("worker_id").eq("project_id", project.id),
        gate.supabase.from("gate_machines").select("equipment_id").eq("project_id", project.id),
      ]);
      const addPeople = fillMissingIds(((havePeople.data || []) as { worker_id: string }[]).map((row) => row.worker_id), ((staff.data || []) as { worker_id: string }[]).map((row) => row.worker_id));
      const addMachines = fillMissingIds(((haveMachines.data || []) as { equipment_id: string }[]).map((row) => row.equipment_id), ((machines.data || []) as { id: string }[]).map((row) => row.id));
      if (addPeople.length) {
        const saved = await gate.supabase.from("gate_people").insert(addPeople.map((worker_id) => ({ project_id: project.id, worker_id })));
        if (saved.error) return jsonError(missingSql(saved.error.message) ? "Chưa chạy file SQL hồ sơ vào cổng." : saved.error.message, 400);
      }
      if (addMachines.length) {
        const saved = await gate.supabase.from("gate_machines").insert(addMachines.map((equipment_id) => ({ project_id: project.id, equipment_id })));
        if (saved.error) return jsonError(missingSql(saved.error.message) ? "Chưa chạy file SQL hồ sơ vào cổng." : saved.error.message, 400);
      }
      return NextResponse.json({ people: addPeople.length, machines: addMachines.length });
    }
    if (kind === "gate_person") {
      const workerId = String(body?.worker_id || "");
      if (!workerId) return jsonError("Chọn người.", 400);
      const saved = await gate.supabase.from("gate_people").upsert({ project_id: project.id, worker_id: workerId });
      if (saved.error) return jsonError(saved.error.message, 400);
      return NextResponse.json({ worker_id: workerId });
    }
    if (kind === "gate_person_remove") {
      const removed = await gate.supabase.from("gate_people").delete().eq("project_id", project.id).eq("worker_id", String(body?.worker_id || ""));
      if (removed.error) return jsonError(removed.error.message, 400);
      return NextResponse.json({ worker_id: body?.worker_id });
    }
    if (kind === "gate_machine") {
      const equipmentId = String(body?.equipment_id || "");
      if (!equipmentId) return jsonError("Chọn máy.", 400);
      const saved = await gate.supabase.from("gate_machines").upsert({ project_id: project.id, equipment_id: equipmentId });
      if (saved.error) return jsonError(saved.error.message, 400);
      return NextResponse.json({ equipment_id: equipmentId });
    }
    if (kind === "gate_machine_remove") {
      const removed = await gate.supabase.from("gate_machines").delete().eq("project_id", project.id).eq("equipment_id", String(body?.equipment_id || ""));
      if (removed.error) return jsonError(removed.error.message, 400);
      return NextResponse.json({ equipment_id: body?.equipment_id });
    }
    if (kind === "machine_paper" || kind === "machine_paper_remove" || kind === "machine_paper_file") {
      if (kind === "machine_paper_remove") {
        const removed = await gate.supabase.from("machine_papers").delete().eq("id", String(body?.id || ""));
        if (removed.error) return jsonError(removed.error.message, 400);
        return NextResponse.json({ id: body?.id });
      }
      if (kind === "machine_paper_file") {
        const fileUrl = String(body?.file_url || "").trim();
        if (!body?.id || !fileUrl) return jsonError("Chọn giấy và tệp.", 400);
        const saved = await gate.supabase.from("machine_papers").update({ file_url: fileUrl }).eq("id", String(body.id));
        if (saved.error) return jsonError(saved.error.message, 400);
        return NextResponse.json({ id: body.id });
      }
      const equipmentId = String(body?.equipment_id || "");
      const paperKind = String(body?.paper_kind || "");
      if (!equipmentId || !isMachinePaperKind(paperKind)) return jsonError("Chọn máy và loại giấy.", 400);
      const saved = await saveOwnedPaper(gate.supabase, "machine_papers", equipmentId, paperKind, body);
      if (saved.error) return jsonError(missingSql(saved.error) ? "Chưa chạy file SQL hồ sơ vào cổng." : saved.error, 400);
      return NextResponse.json({ id: saved.id });
    }
    if (kind === "project_paper" || kind === "project_paper_remove" || kind === "project_paper_file") {
      if (kind === "project_paper_remove") {
        const removed = await gate.supabase.from("project_papers").delete().eq("id", String(body?.id || ""));
        if (removed.error) return jsonError(removed.error.message, 400);
        return NextResponse.json({ id: body?.id });
      }
      if (kind === "project_paper_file") {
        const fileUrl = String(body?.file_url || "").trim();
        if (!body?.id || !fileUrl) return jsonError("Chọn giấy và tệp.", 400);
        const saved = await gate.supabase.from("project_papers").update({ file_url: fileUrl }).eq("id", String(body.id));
        if (saved.error) return jsonError(saved.error.message, 400);
        return NextResponse.json({ id: body.id });
      }
      const paperKind = String(body?.paper_kind || "");
      if (!isProjectPaperKind(paperKind)) return jsonError("Chọn loại giấy công trình.", 400);
      const saved = await saveOwnedPaper(gate.supabase, "project_papers", project.id, paperKind, body);
      if (saved.error) return jsonError(missingSql(saved.error) ? "Chưa chạy file SQL hồ sơ vào cổng." : saved.error, 400);
      return NextResponse.json({ id: saved.id });
    }
    if (kind === "fill_day") {
      const date = String(body?.date || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return jsonError("Chọn ngày.", 400);
      const [gateMachines, have] = await Promise.all([
        gate.supabase.from("gate_machines").select("equipment_id").eq("project_id", project.id),
        gate.supabase.from("day_vehicles").select("equipment_id").eq("project_id", project.id).eq("work_date", date),
      ]);
      const add = fillMissingIds(((have.data || []) as { equipment_id: string }[]).map((row) => row.equipment_id), ((gateMachines.data || []) as { equipment_id: string }[]).map((row) => row.equipment_id));
      if (add.length) {
        const saved = await gate.supabase.from("day_vehicles").insert(add.map((equipment_id) => ({ project_id: project.id, equipment_id, work_date: date })));
        if (saved.error) return jsonError(missingSql(saved.error.message) ? "Chưa chạy file SQL hồ sơ vào cổng." : saved.error.message, 400);
      }
      return NextResponse.json({ vehicles: add.length });
    }
    if (kind === "day_vehicle") {
      const date = String(body?.date || "").slice(0, 10);
      const equipmentId = String(body?.equipment_id || "");
      if (!equipmentId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return jsonError("Chọn xe và ngày.", 400);
      const saved = await gate.supabase.from("day_vehicles").upsert({ project_id: project.id, equipment_id: equipmentId, work_date: date }, { onConflict: "project_id,equipment_id,work_date" });
      if (saved.error) return jsonError(saved.error.message, 400);
      return NextResponse.json({ equipment_id: equipmentId });
    }
    if (kind === "day_vehicle_remove") {
      const removed = await gate.supabase.from("day_vehicles").delete().eq("id", String(body?.id || ""));
      if (removed.error) return jsonError(removed.error.message, 400);
      return NextResponse.json({ id: body?.id });
    }
    return jsonError("Không rõ việc cần lưu.", 400);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không lưu được hồ sơ vào cổng.", 400);
  }
}

async function saveOwnedPaper(
  supabase: Db,
  table: "worker_safety" | "machine_papers" | "project_papers",
  ownerId: string,
  paperKind: string,
  body: Record<string, unknown> | null,
) {
  const fields = {
    kind: paperKind,
    title: paperKindLabel(paperKind),
    paper_no: String(body?.paper_no || "").trim() || null,
    issued_on: String(body?.issued_on || "").slice(0, 10) || null,
    expires_on: String(body?.expires_on || "").slice(0, 10) || null,
    file_url: String(body?.file_url || "").trim() || null,
    note: String(body?.note || "").trim() || null,
  };
  const listed = table === "worker_safety"
    ? await supabase.from("worker_safety").select("id, kind, title, issued_on, expires_on, file_url").eq("worker_id", ownerId)
    : table === "machine_papers"
      ? await supabase.from("machine_papers").select("id, kind, title, issued_on, expires_on, file_url").eq("equipment_id", ownerId)
      : await supabase.from("project_papers").select("id, kind, title, issued_on, expires_on, file_url").eq("project_id", ownerId);
  if (listed.error) return { error: listed.error.message, id: "" };
  const current = pickPaperForKind((listed.data || []) as { id: string; kind?: string | null; title?: string | null; issued_on?: string | null; expires_on?: string | null; file_url?: string | null }[], paperKind);
  if (current) {
    const kept = { ...fields, file_url: keepPaperFile(fields.file_url, current.file_url) };
    const updated = table === "worker_safety"
      ? await supabase.from("worker_safety").update(kept).eq("id", current.id).select("id").single()
      : table === "machine_papers"
        ? await supabase.from("machine_papers").update(kept).eq("id", current.id).select("id").single()
        : await supabase.from("project_papers").update(kept).eq("id", current.id).select("id").single();
    if (updated.error) return { error: updated.error.message, id: "" };
    return { error: "", id: (updated.data as { id: string }).id };
  }
  const inserted = table === "worker_safety"
    ? await supabase.from("worker_safety").insert({ worker_id: ownerId, ...fields }).select("id").single()
    : table === "machine_papers"
      ? await supabase.from("machine_papers").insert({ equipment_id: ownerId, ...fields }).select("id").single()
      : await supabase.from("project_papers").insert({ project_id: ownerId, ...fields }).select("id").single();
  if (inserted.error) return { error: inserted.error.message, id: "" };
  return { error: "", id: (inserted.data as { id: string }).id };
}
