import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { jsonError } from "@/lib/data/field";
import { requireAnyDuty } from "@/lib/data/people";
import { projectByCode } from "@/lib/data/registers";

export const runtime = "nodejs";

type DiaryRow = {
  diary_date: string;
  task_id: string | null;
  work_note: string | null;
  quantity: number | null;
  weather: string | null;
  site_condition: string | null;
  safety_status: string | null;
  incident_note: string | null;
  instruction_note: string | null;
  image_urls: string[] | null;
};

const WEEKDAY = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

function weekday(date: string) {
  const parsed = new Date(`${date}T12:00:00+07:00`);
  return WEEKDAY[parsed.getDay()] || "";
}

export async function GET(request: Request) {
  const gate = await requireAnyDuty(["quan_ly"]);
  if (!gate.user || !gate.supabase) return gate.response;
  const url = new URL(request.url);
  const code = url.searchParams.get("project") || "";
  const from = (url.searchParams.get("from") || "").slice(0, 10);
  const to = (url.searchParams.get("to") || "").slice(0, 10);
  if (!code || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) {
    return jsonError("Chọn công trình và khoảng ngày hợp lệ.", 400);
  }
  if (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) > 62 * 86400000) {
    return jsonError("Khoảng báo cáo tối đa 62 ngày.", 400);
  }
  try {
    const project = await projectByCode(gate.supabase, code, gate.user.id);
    if (!project) return jsonError("Không tìm thấy công trình.", 404);
    const full = await gate.supabase.from("projects").select("name, customer, summary_note").eq("id", project.id).maybeSingle();
    const info = (full.data || {}) as { name?: string; customer?: string | null; summary_note?: string | null };
    const [listed, attendance, tasks] = await Promise.all([
      gate.supabase
        .from("diaries")
        .select("task_id, diary_date, work_note, quantity, weather, site_condition, safety_status, incident_note, instruction_note, image_urls")
        .eq("project_id", project.id)
        .gte("diary_date", from)
        .lte("diary_date", to)
        .order("diary_date"),
      gate.supabase.from("attendance").select("work_date, status").eq("project_id", project.id).gte("work_date", from).lte("work_date", to),
      gate.supabase.from("tasks").select("id, code, subject, status").eq("project_id", project.id),
    ]);
    if (listed.error) return jsonError(listed.error.message, 400);
    if (tasks.error) return jsonError(tasks.error.message, 400);
    const list = (listed.data || []) as DiaryRow[];
    const names = new Map(((tasks.data || []) as { id: string; code: string | null; subject: string | null; status: string | null }[]).map((task) => [task.id, task]));
    const days = new Map<string, { date: string; weather: string; site: string; safety: string; lines: string[]; issues: string[]; ideas: string[] }>();
    const byTask = new Map<string, { code: string; notes: string[]; issues: string[]; status: string }>();
    const photos: string[][] = [["Ngày", "Hạng mục", "Ảnh"]];
    for (const row of list) {
      const date = String(row.diary_date).slice(0, 10);
      const day = days.get(date) || { date, weather: "", site: "", safety: "", lines: [], issues: [], ideas: [] };
      if (!day.weather && row.weather) day.weather = row.weather;
      if (!day.site && row.site_condition) day.site = row.site_condition;
      if (!day.safety && row.safety_status) day.safety = row.safety_status;
      const task = row.task_id ? names.get(row.task_id) : undefined;
      const title = task?.subject || (row.task_id ? "Việc trong ngày" : "Chung");
      if (row.work_note) {
        const qty = row.quantity ? ` (${row.quantity})` : "";
        day.lines.push(`${title}: ${row.work_note}${qty}`);
        const bucket = byTask.get(title) || { code: task?.code || code, notes: [], issues: [], status: task?.status || "" };
        bucket.notes.push(`${date}: ${row.work_note}${qty}`);
        byTask.set(title, bucket);
      }
      if (row.incident_note && !day.issues.includes(row.incident_note)) {
        day.issues.push(row.incident_note);
        const bucket = byTask.get(title) || { code: task?.code || code, notes: [], issues: [], status: task?.status || "" };
        bucket.issues.push(`${date}: ${row.incident_note}`);
        byTask.set(title, bucket);
      }
      if (row.instruction_note && !day.ideas.includes(row.instruction_note)) day.ideas.push(row.instruction_note);
      for (const photo of row.image_urls || []) {
        if (photo) photos.push([date, title, photo]);
      }
      days.set(date, day);
    }
    const report = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
    const present = new Map<string, number>();
    if (!attendance.error) {
      for (const row of (attendance.data || []) as { work_date: string; status: string | null }[]) {
        if (row.status === "Vắng") continue;
        const date = String(row.work_date).slice(0, 10);
        present.set(date, (present.get(date) || 0) + 1);
      }
    }
    const rows: string[][] = [
      ["DỰ ÁN", info.name || project.name || code],
      ["HẠNG MỤC", info.customer || ""],
      ["MÃ CÔNG TRÌNH", code],
      ["Giai đoạn", "Từ", from, "Đến", to],
      [],
      ["I./ CÔNG TÁC HIỆN TRƯỜNG"],
      ["1. AN TOÀN VÀ HIỆN TRƯỜNG"],
      ["Ngày", "Thứ", "Thời tiết", "Hiện trường", "An toàn", "Việc đã làm", "Vấn đề"],
      ...report.map((day) => [day.date, weekday(day.date), day.weather, day.site, day.safety, day.lines.join("\n"), day.issues.join("\n")]),
      [],
      ["2. NHÂN LỰC"],
      ["Ngày", "Thứ", "Số người có mặt"],
      ...report.map((day) => [day.date, weekday(day.date), String(present.get(day.date) || 0)]),
      [],
      ["3/ KHỐI LƯỢNG THỰC HIỆN - ĐÁNH GIÁ TIẾN ĐỘ"],
      ["NỘI DUNG CÔNG VIỆC", "MÃ", "VIỆC TRONG KỲ", "TÌNH TRẠNG", "VẤN ĐỀ TRONG KỲ"],
      ...[...byTask.entries()].map(([task, bucket]) => [task, bucket.code, bucket.notes.join("\n"), bucket.status, bucket.issues.join("\n")]),
      [],
      ["II./ Ý KIẾN, ĐỀ XUẤT"],
      [info.summary_note || report.flatMap((day) => day.ideas).join("\n")],
    ];
    const book = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet["!cols"] = [{ wch: 36 }, { wch: 22 }, { wch: 42 }, { wch: 18 }, { wch: 18 }, { wch: 48 }, { wch: 36 }];
    XLSX.utils.book_append_sheet(book, sheet, "Weekly report");
    const images = XLSX.utils.aoa_to_sheet(photos.length > 1 ? photos : [["Ngày", "Hạng mục", "Ảnh"], ["", "", "Không có ảnh trong kỳ"]]);
    images["!cols"] = [{ wch: 14 }, { wch: 36 }, { wch: 80 }];
    XLSX.utils.book_append_sheet(book, images, "Anh");
    const bytes = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="${code}-bao-cao-${from}-${to}.xlsx"`,
      },
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không xuất được báo cáo.", 400);
  }
}
