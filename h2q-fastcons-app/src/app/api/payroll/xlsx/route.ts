import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { jsonError } from "@/lib/data/field";
import { GET as payrollGet } from "../route";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const loaded = await payrollGet(request);
  const body = await loaded.json() as { message?: string; people?: { name: string; dayUnits: number; gross?: number; bhxhWorker?: number; tax?: number; net: number; missing?: boolean }[] };
  if (!loaded.ok) return jsonError(body.message || "Không tải được bảng lương.", loaded.status);
  const period = new URL(request.url).searchParams.get("period") || "";
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet((body.people || []).map((row) => ({
    "Họ tên": row.name,
    Công: row.dayUnits,
    Gross: row.gross || 0,
    BHXH: row.bhxhWorker || 0,
    Thuế: row.tax || 0,
    "Thực lĩnh": row.net,
    "Thiếu hồ sơ": row.missing ? "Có" : "",
  }))), "Luong");
  const bytes = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="bang-luong-${period}.xlsx"`,
    },
  });
}
