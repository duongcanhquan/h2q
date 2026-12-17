import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { integrationDenied } from "@/lib/integration/gate";
import { exportSource, listReports } from "@/lib/integration/load";
import { periodRange } from "@/lib/integration/read";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = integrationDenied(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const format = (url.searchParams.get("format") || "json").toLowerCase();
  if (format === "pdf") {
    return NextResponse.json({ error: "bad_request", message: "Chưa có PDF. Dùng format=json hoặc format=xlsx." }, { status: 400 });
  }
  if (format !== "json" && format !== "xlsx") {
    return NextResponse.json({ error: "bad_request", message: "format nhận json hoặc xlsx." }, { status: 400 });
  }
  const period = (url.searchParams.get("period") || "").toLowerCase();
  const range = periodRange(period, (url.searchParams.get("from_date") || "").slice(0, 10), (url.searchParams.get("to_date") || "").slice(0, 10), todayInHoChiMinh());
  if (!range) {
    return NextResponse.json({ error: "bad_request", message: "from_date và to_date phải là YYYY-MM-DD, không quá 62 ngày." }, { status: 400 });
  }
  const projectId = url.searchParams.get("project_id") || "";
  if (!projectId) return NextResponse.json({ error: "bad_request", message: "Thiếu project_id." }, { status: 400 });
  try {
    const db = createSupabaseAdmin();
    if (format === "xlsx") {
      const built = await exportSource(db, projectId, range.from, range.to);
      if (!built) return NextResponse.json({ error: "not_found", message: "Không tìm thấy dự án." }, { status: 404 });
      const bytes = XLSX.write(built.book, { type: "buffer", bookType: "xlsx" }) as Buffer;
      return new NextResponse(new Uint8Array(bytes), {
        headers: {
          "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "content-disposition": `attachment; filename="${built.project.code}-bao-cao-${range.from}-${range.to}.xlsx"`,
        },
      });
    }
    const listed = await listReports(db, { projectId, from: range.from, to: range.to, rangeFrom: 0, rangeTo: 499 });
    if (listed.missing) return NextResponse.json({ error: "not_found", message: "Không tìm thấy dự án." }, { status: 404 });
    return NextResponse.json({
      project_id: listed.data[0]?.project_id || projectId,
      from_date: range.from,
      to_date: range.to,
      period: period || "custom",
      total: listed.total,
      reports: listed.data,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi hệ thống.";
    return NextResponse.json({ error: "server_error", message }, { status: 500 });
  }
}
