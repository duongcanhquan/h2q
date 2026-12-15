import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { jsonError } from "@/lib/data/field";
import { requireAdmin } from "@/lib/data/people";
import { projectByCode } from "@/lib/data/registers";

export const runtime = "nodejs";

type Diary = {
  diary_date: string;
  work_note: string | null;
  incident_note: string | null;
  weather: string | null;
  image_urls: string[] | null;
};

export async function GET(request: Request) {
  const gate = await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const url = new URL(request.url);
  const code = url.searchParams.get("project") || "";
  if (!code) return jsonError("Chọn công trình.", 400);
  try {
    const project = await projectByCode(gate.supabase, code, gate.user.id);
    if (!project) return jsonError("Không tìm thấy công trình.", 404);
    const [diaries, photos] = await Promise.all([
      gate.supabase.from("diaries").select("diary_date, work_note, incident_note, weather, image_urls").eq("project_id", project.id).order("diary_date", { ascending: false }).limit(120),
      gate.supabase.from("documents").select("id, title, file_url, taken_on, kind").eq("project_id", project.id).in("kind", ["hien_trang", "tien_do"]).order("taken_on", { ascending: false }).limit(80),
    ]);
    if (diaries.error) return jsonError(diaries.error.message, 400);
    const days = new Map<string, { date: string; weather: string; notes: string[]; issues: string[]; photos: string[] }>();
    for (const row of (diaries.data || []) as Diary[]) {
      const date = String(row.diary_date).slice(0, 10);
      const day = days.get(date) || { date, weather: row.weather || "", notes: [], issues: [], photos: [] };
      if (row.work_note) day.notes.push(row.work_note);
      if (row.incident_note) day.issues.push(row.incident_note);
      day.photos.push(...(row.image_urls || []));
      if (!day.weather && row.weather) day.weather = row.weather;
      days.set(date, day);
    }
    const report = [...days.values()];
    const images = photos.error ? [] : photos.data || [];
    if (url.searchParams.get("format") === "xlsx") {
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(report.map((day) => ({
        Ngay: day.date,
        Thoi_tiet: day.weather,
        Da_lam: day.notes.join(" | "),
        Van_de: day.issues.join(" | "),
        So_anh: day.photos.length,
      }))), "Bao cao");
      XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet((images as { title: string; taken_on: string; kind: string; file_url: string }[]).map((photo) => ({
        Ngay: photo.taken_on,
        Loai: photo.kind === "hien_trang" ? "Hien trang" : "Tien do",
        Tieu_de: photo.title,
        Anh: photo.file_url,
      }))), "Anh");
      const bytes = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
      return new NextResponse(new Uint8Array(bytes), {
        headers: {
          "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "content-disposition": `attachment; filename="${project.code}-bao-cao.xlsx"`,
        },
      });
    }
    return NextResponse.json({ project, days: report, photos: images });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Không tải được báo cáo.", 400);
  }
}
