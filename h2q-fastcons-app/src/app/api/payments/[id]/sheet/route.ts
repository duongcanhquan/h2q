import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { jsonError } from "@/lib/data/field";
import { requireDuty } from "@/lib/data/people";
import type { PaymentCertificateRow, PaymentLineRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const gate = await requireDuty("ke_toan");
  if (!gate.user || !gate.supabase) return gate.response;
  const id = decodeURIComponent((await params).id);
  const found = await gate.supabase.from("payment_certificates").select("*").eq("id", id).maybeSingle();
  if (found.error) return jsonError(found.error.message, 400);
  if (!found.data) return jsonError("Không tìm thấy hồ sơ thanh toán.", 404);
  const certificate = found.data as PaymentCertificateRow;
  const lines = await gate.supabase.from("payment_lines").select("*").eq("certificate_id", id);
  if (lines.error) return jsonError(lines.error.message, 400);

  const rows = ((lines.data || []) as PaymentLineRow[]).map((line) => ({
    description: line.description,
    qty: Number(line.qty),
    rate: Number(line.rate),
    amount: Number(line.amount),
    source: line.source,
  }));
  rows.push({
    description: "Còn lại sau giữ",
    qty: 0,
    rate: Number(certificate.retention_percent),
    amount: Number(certificate.net),
    source: certificate.status,
  });

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), "Thanh toan");
  const bytes = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${certificate.code}.xlsx"`,
    },
  });
}
