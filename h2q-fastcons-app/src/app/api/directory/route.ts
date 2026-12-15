import { NextResponse } from "next/server";
import { jsonError } from "@/lib/data/field";
import { requireAdmin, requireDuty } from "@/lib/data/people";
import type { CustomerRow, ProfileRow, SubcontractorRow, SupplierRow, WorkerRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

function text(value: unknown) {
  const trimmed = String(value || "").trim();
  return trimmed || null;
}

function missingTable(message: string) {
  return /customers|schema cache|does not exist|relation/i.test(message);
}

function directoryWriteError(message: string) {
  if (missingTable(message)) return "Chưa chạy file SQL kho dữ liệu trên Supabase.";
  if (/row-level security|permission denied/i.test(message)) return "Chưa chạy file SQL cho phép quản lý thêm khách hàng và nhân công.";
  return message;
}

export async function GET() {
  const gate = await requireDuty("quan_ly");
  if (!gate.user || !gate.supabase) return gate.response;
  const { supabase } = gate;
  const withKind = await supabase.from("workers").select("id, full_name, phone, role_title, kind, profile_id, note").order("full_name");
  const workers = withKind.error && /kind|note|schema cache|column/i.test(withKind.error.message)
    ? await supabase.from("workers").select("id, full_name, phone, role_title, kind, profile_id").order("full_name")
    : withKind;
  const workersPlain = workers.error && /kind|schema cache/i.test(workers.error.message)
    ? await supabase.from("workers").select("id, full_name, phone, role_title, profile_id").order("full_name")
    : workers;
  const contractorsNoted = await supabase.from("subcontractors").select("id, name, phone, tax_code, note").order("name");
  const contractors = contractorsNoted.error && /note|column|schema cache/i.test(contractorsNoted.error.message)
    ? await supabase.from("subcontractors").select("id, name, phone, tax_code").order("name")
    : contractorsNoted;
  const suppliersNoted = await supabase.from("suppliers").select("id, name, phone, tax_code, trade, note").order("name");
  const suppliers = suppliersNoted.error && /note|column|schema cache/i.test(suppliersNoted.error.message)
    ? await supabase.from("suppliers").select("id, name, phone, tax_code, trade").order("name")
    : suppliersNoted;
  const [customers, profiles] = await Promise.all([
    supabase.from("customers").select("id, name, phone, tax_code, address, note").order("name"),
    supabase.from("profiles").select("id, full_name, email, app_role, duties").order("full_name"),
  ]);
  if (customers.error && missingTable(customers.error.message)) {
    return jsonError("Chưa chạy file SQL kho dữ liệu trên Supabase.", 400);
  }
  for (const result of [customers, contractors, suppliers, workersPlain, profiles]) {
    if (result.error) return jsonError(result.error.message, 400);
  }
  const people = (workersPlain.data || []) as Pick<WorkerRow, "id" | "full_name" | "phone" | "role_title" | "kind" | "profile_id" | "note">[];
  const accounts = ((profiles.data || []) as Pick<ProfileRow, "id" | "full_name" | "email" | "app_role" | "duties">[]).filter((row) => {
    if (row.app_role === "admin") return true;
    return Array.isArray(row.duties) && row.duties.includes("thi_cong");
  });
  return NextResponse.json({
    can_write: gate.access.role === "admin",
    customers: (customers.data || []) as Pick<CustomerRow, "id" | "name" | "phone" | "tax_code" | "address" | "note">[],
    contractors: (contractors.data || []) as Pick<SubcontractorRow, "id" | "name" | "phone" | "tax_code">[],
    suppliers: (suppliers.data || []) as Pick<SupplierRow, "id" | "name" | "phone" | "tax_code" | "trade">[],
    workers: people.filter((row) => (row.kind || "nhan_cong") !== "ky_su"),
    engineers: people.filter((row) => row.kind === "ky_su"),
    accounts,
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const kind = String(body?.kind || "");
  const gate = kind === "customer" || kind === "worker" ? await requireDuty("quan_ly") : await requireAdmin();
  if (!gate.user || !gate.supabase) return gate.response;
  const name = String(body?.name || "").trim();
  if (!name) return jsonError("Nhập tên.", 400);
  const sameName = name.toLocaleLowerCase("vi");
  const phone = text(body?.phone);
  const tax = text(body?.tax_code);
  const { supabase } = gate;

  if (kind === "customer") {
    const existing = await supabase.from("customers").select("id, name");
    if (existing.error) return jsonError(missingTable(existing.error.message) ? "Chưa chạy file SQL kho dữ liệu trên Supabase." : existing.error.message, 400);
    if (((existing.data || []) as { name: string }[]).some((row) => row.name.toLocaleLowerCase("vi") === sameName)) {
      return jsonError("Khách hàng này đã có trong kho.", 400);
    }
    const inserted = await supabase.from("customers").insert({
      name,
      phone,
      tax_code: tax,
      address: text(body?.address),
      note: text(body?.note),
    }).select("id").single();
    if (inserted.error) {
      return jsonError(directoryWriteError(inserted.error.message), 400);
    }
    return NextResponse.json({ id: (inserted.data as { id: string }).id });
  }
  if (kind === "contractor") {
    const existing = await supabase.from("subcontractors").select("name");
    if (existing.error) return jsonError(existing.error.message, 400);
    if (((existing.data || []) as { name: string }[]).some((row) => row.name.toLocaleLowerCase("vi") === sameName)) {
      return jsonError("Nhà thầu này đã có trong kho.", 400);
    }
    let inserted = await supabase.from("subcontractors").insert({ name, phone, tax_code: tax, note: text(body?.note) }).select("id").single();
    if (inserted.error && /note|column|schema cache/i.test(inserted.error.message)) {
      return jsonError("Chưa chạy file SQL mô tả kho dữ liệu trên Supabase.", 400);
    }
    if (inserted.error) return jsonError(inserted.error.message, 400);
    return NextResponse.json({ id: (inserted.data as { id: string }).id });
  }
  if (kind === "supplier") {
    const existing = await supabase.from("suppliers").select("name");
    if (existing.error) return jsonError(existing.error.message, 400);
    if (((existing.data || []) as { name: string }[]).some((row) => row.name.toLocaleLowerCase("vi") === sameName)) {
      return jsonError("Nhà cung cấp này đã có trong kho.", 400);
    }
    const inserted = await supabase.from("suppliers").insert({
      name,
      phone,
      tax_code: tax,
      trade: text(body?.trade),
      note: text(body?.note),
    }).select("id").single();
    if (inserted.error && /note|column|schema cache/i.test(inserted.error.message)) {
      return jsonError("Chưa chạy file SQL mô tả kho dữ liệu trên Supabase.", 400);
    }
    if (inserted.error) return jsonError(inserted.error.message, 400);
    return NextResponse.json({ id: (inserted.data as { id: string }).id });
  }
  if (kind === "worker" || kind === "engineer") {
    const existing = await supabase.from("workers").select("full_name, phone, kind");
    if (existing.error && !/kind|schema cache/i.test(existing.error.message)) return jsonError(existing.error.message, 400);
    const people = existing.error ? [] : (existing.data || []) as { full_name: string; phone: string | null; kind?: string | null }[];
    const workerKind = kind === "engineer" ? "ky_su" : "nhan_cong";
    if (people.some((row) => row.full_name.toLocaleLowerCase("vi") === sameName && (row.phone || "") === (phone || "") && (row.kind || "nhan_cong") === workerKind)) {
      return jsonError("Người này đã có trong kho.", 400);
    }
    const inserted = await supabase.from("workers").insert({
      full_name: name,
      phone,
      role_title: kind === "engineer" ? "Kỹ sư" : text(body?.role_title),
      kind: kind === "engineer" ? "ky_su" : "nhan_cong",
      profile_id: text(body?.profile_id),
      note: text(body?.note),
    }).select("id").single();
    if (inserted.error) {
      const message = /note|column/i.test(inserted.error.message)
        ? "Chưa chạy file SQL mô tả kho dữ liệu trên Supabase."
        : /kind|schema cache/i.test(inserted.error.message)
          ? "Chưa chạy file SQL kho dữ liệu trên Supabase."
          : directoryWriteError(inserted.error.message);
      return jsonError(message, 400);
    }
    return NextResponse.json({ id: (inserted.data as { id: string }).id });
  }
  return jsonError("Không rõ loại dữ liệu.", 400);
}
