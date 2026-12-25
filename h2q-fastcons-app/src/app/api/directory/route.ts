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

function missingLocation(message: string) {
  return /site_lat|site_lng|clock_radius_m|map_url|schema cache|column/i.test(message);
}

function wantsLocation(patch: { site_lat: number | null; site_lng: number | null; map_url: string | null; clock_radius_m: number }) {
  return patch.site_lat != null || patch.site_lng != null || Boolean(patch.map_url) || patch.clock_radius_m !== 300;
}

function directoryWriteError(message: string) {
  if (missingTable(message)) return "Chưa chạy file SQL kho dữ liệu trên Supabase.";
  if (missingLocation(message)) return "Chưa chạy file SQL vị trí nhà máy khách trên Supabase. Dán file 20261225101000_run_customer_location.sql rồi tải lại.";
  if (/row-level security|permission denied/i.test(message)) return "Chưa chạy file SQL cho phép quản lý thêm khách hàng và nhân công.";
  return message;
}

function coord(value: unknown, kind: "lat" | "lng") {
  if (value == null || value === "") return null;
  const next = Number(value);
  if (!Number.isFinite(next)) return null;
  if (kind === "lat" && (next < -90 || next > 90)) return null;
  if (kind === "lng" && (next < -180 || next > 180)) return null;
  return next;
}

function radiusOf(value: unknown) {
  const next = Number(value);
  if (!Number.isFinite(next)) return 300;
  return Math.min(5000, Math.max(50, Math.round(next)));
}

function customerPatch(body: Record<string, unknown> | null) {
  return {
    name: String(body?.name || "").trim(),
    phone: text(body?.phone),
    tax_code: text(body?.tax_code),
    address: text(body?.address),
    note: text(body?.note),
    site_lat: coord(body?.site_lat, "lat"),
    site_lng: coord(body?.site_lng, "lng"),
    clock_radius_m: radiusOf(body?.clock_radius_m),
    map_url: text(body?.map_url),
  };
}

export async function GET() {
  const gate = await requireDuty("quan_ly");
  if (!gate.user || !gate.supabase) return gate.response;
  const { supabase } = gate;
  const [withKind, contractorsNoted, suppliersNoted, customers, profiles] = await Promise.all([
    supabase.from("workers").select("id, full_name, phone, role_title, kind, profile_id, note").order("full_name"),
    supabase.from("subcontractors").select("id, name, phone, tax_code, note").order("name"),
    supabase.from("suppliers").select("id, name, phone, tax_code, trade, note").order("name"),
    supabase.from("customers").select("id, name, phone, tax_code, address, note, site_lat, site_lng, clock_radius_m, map_url").order("name"),
    supabase.from("profiles").select("id, full_name, email, app_role, duties").order("full_name"),
  ]);
  const workers = withKind.error && /kind|note|schema cache|column/i.test(withKind.error.message)
    ? await supabase.from("workers").select("id, full_name, phone, role_title, kind, profile_id").order("full_name")
    : withKind;
  const workersPlain = workers.error && /kind|schema cache/i.test(workers.error.message)
    ? await supabase.from("workers").select("id, full_name, phone, role_title, profile_id").order("full_name")
    : workers;
  const contractors = contractorsNoted.error && /note|column|schema cache/i.test(contractorsNoted.error.message)
    ? await supabase.from("subcontractors").select("id, name, phone, tax_code").order("name")
    : contractorsNoted;
  const suppliers = suppliersNoted.error && /note|column|schema cache/i.test(suppliersNoted.error.message)
    ? await supabase.from("suppliers").select("id, name, phone, tax_code, trade").order("name")
    : suppliersNoted;
  const locationMissing = Boolean(customers.error && missingLocation(customers.error.message));
  const customerRows = locationMissing
    ? await supabase.from("customers").select("id, name, phone, tax_code, address, note").order("name")
    : customers;
  if (customerRows.error && missingTable(customerRows.error.message)) {
    return jsonError("Chưa chạy file SQL kho dữ liệu trên Supabase.", 400);
  }
  for (const result of [customerRows, contractors, suppliers, workersPlain, profiles]) {
    if (result.error) return jsonError(result.error.message, 400);
  }
  const people = (workersPlain.data || []) as Pick<WorkerRow, "id" | "full_name" | "phone" | "role_title" | "kind" | "profile_id" | "note">[];
  const accounts = ((profiles.data || []) as Pick<ProfileRow, "id" | "full_name" | "email" | "app_role" | "duties">[]).filter((row) => {
    if (row.app_role === "admin") return true;
    return Array.isArray(row.duties) && row.duties.includes("thi_cong");
  });
  return NextResponse.json({
    can_write: gate.access.role === "admin" || gate.access.duties.includes("quan_ly"),
    location_ready: !locationMissing,
    sql: locationMissing
      ? "Chưa chạy file SQL vị trí nhà máy khách. Dán file 20261225101000_run_customer_location.sql trên Supabase rồi tải lại. Vẫn sửa được tên và địa chỉ."
      : "",
    customers: (customerRows.data || []) as Pick<CustomerRow, "id" | "name" | "phone" | "tax_code" | "address" | "note" | "site_lat" | "site_lng" | "clock_radius_m" | "map_url">[],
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
    const patch = customerPatch(body);
    if ((body?.site_lat != null && String(body.site_lat).trim() && patch.site_lat == null) || (body?.site_lng != null && String(body.site_lng).trim() && patch.site_lng == null)) {
      return jsonError("Tọa độ nhà máy không hợp lệ.", 400);
    }
    if ((patch.site_lat == null) !== (patch.site_lng == null)) {
      return jsonError("Nhập đủ vĩ độ và kinh độ nhà máy.", 400);
    }
    let inserted = await supabase.from("customers").insert(patch).select("id").single();
    if (inserted.error && missingLocation(inserted.error.message)) {
      if (wantsLocation(patch)) {
        return jsonError("Chưa chạy file SQL vị trí nhà máy khách trên Supabase. Dán file 20261225101000_run_customer_location.sql rồi lưu lại toạ độ.", 400);
      }
      inserted = await supabase.from("customers").insert({
        name,
        phone,
        tax_code: tax,
        address: text(body?.address),
        note: text(body?.note),
      }).select("id").single();
    }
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
    const inserted = await supabase.from("subcontractors").insert({ name, phone, tax_code: tax, note: text(body?.note) }).select("id").single();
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

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const kind = String(body?.kind || "");
  if (kind !== "customer") return jsonError("Chỉ sửa được khách hàng.", 400);
  const gate = await requireDuty("quan_ly");
  if (!gate.user || !gate.supabase) return gate.response;
  const id = String(body?.id || "").trim();
  const patch = customerPatch(body);
  if (!id) return jsonError("Chọn khách hàng.", 400);
  if (!patch.name) return jsonError("Nhập tên.", 400);
  if ((body?.site_lat != null && String(body.site_lat).trim() && patch.site_lat == null) || (body?.site_lng != null && String(body.site_lng).trim() && patch.site_lng == null)) {
    return jsonError("Tọa độ nhà máy không hợp lệ.", 400);
  }
  if ((patch.site_lat == null) !== (patch.site_lng == null)) {
    return jsonError("Nhập đủ vĩ độ và kinh độ nhà máy.", 400);
  }

  const existing = await gate.supabase.from("customers").select("id, name");
  if (existing.error) return jsonError(missingTable(existing.error.message) ? "Chưa chạy file SQL kho dữ liệu trên Supabase." : existing.error.message, 400);
  const sameName = patch.name.toLocaleLowerCase("vi");
  if (((existing.data || []) as { id: string; name: string }[]).some((row) => row.id !== id && row.name.toLocaleLowerCase("vi") === sameName)) {
    return jsonError("Tên khách hàng này đã có trong kho.", 400);
  }

  let updated = await gate.supabase.from("customers").update(patch).eq("id", id).select("id");
  if (updated.error && missingLocation(updated.error.message)) {
    if (wantsLocation(patch)) {
      return jsonError("Chưa chạy file SQL vị trí nhà máy khách trên Supabase. Dán file 20261225101000_run_customer_location.sql rồi lưu lại toạ độ.", 400);
    }
    updated = await gate.supabase.from("customers").update({
      name: patch.name,
      phone: patch.phone,
      tax_code: patch.tax_code,
      address: patch.address,
      note: patch.note,
    }).eq("id", id).select("id");
  }
  if (updated.error) return jsonError(directoryWriteError(updated.error.message), 400);
  if (!(updated.data || []).length) {
    return jsonError("Không sửa được khách hàng. Chạy file SQL 20261225101000_run_customer_location.sql để mở quyền sửa, rồi thử lại.", 400);
  }
  return NextResponse.json({ id });
}
