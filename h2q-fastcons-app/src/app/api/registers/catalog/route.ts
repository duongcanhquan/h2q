import { NextResponse } from "next/server";
import { jsonError, readPages } from "@/lib/data/field";
import { hideMoneyFields } from "@/lib/construction/office-money";
import { SEED_GROUPS } from "@/lib/construction/supplier-catalog";
import { ratesVisible } from "@/lib/data/site-access";
import { fail, officeRead, officeWrite } from "@/lib/data/registers";
import type { CatalogGroupRow, CatalogItemRow, CatalogQuoteRow, CustomerRow, SupplierCustomerRow, SupplierRow } from "@/lib/supabase/database.types";

export const runtime = "nodejs";

function missingSql(message: string) {
  return /catalog_groups|catalog_items|catalog_quotes|supplier_customers|schema cache|does not exist|column/i.test(message);
}

const SQL_HINT = "Chưa chạy file SQL sổ nhà cung cấp trên Supabase. Dán file 20261224111000_run_supplier_catalog.sql rồi tải lại.";

export async function GET() {
  const gate = await officeRead();
  if (!gate.user || !gate.supabase) return gate.response;
  try {
    const showRates = await ratesVisible(gate.supabase, gate.user.id);
    const [customers, projectsFirst, suppliers, groupsFirst] = await Promise.all([
      gate.supabase.from("customers").select("id, name, address, phone, site_lat, site_lng, clock_radius_m, map_url").order("name"),
      gate.supabase.from("projects").select("id, code, name, customer, customer_id, site_address").order("name"),
      gate.supabase.from("suppliers").select("id, name, tax_code, phone, trade, note, address, area, map_url").order("name"),
      gate.supabase.from("catalog_groups").select("id, kind, name, sort_no").order("sort_no"),
    ]);
    const customersPlain = customers.error && /site_lat|site_lng|clock_radius_m|map_url/i.test(customers.error.message)
      ? await gate.supabase.from("customers").select("id, name, address, phone").order("name")
      : customers;
    const projects = projectsFirst.error && /customer_id|schema cache|column/i.test(projectsFirst.error.message)
      ? await gate.supabase.from("projects").select("id, code, name, customer, site_address").order("name")
      : projectsFirst;
    const supplierRows = suppliers.error && /address|area|map_url|schema cache|column/i.test(suppliers.error.message)
      ? await gate.supabase.from("suppliers").select("id, name, tax_code, phone, trade, note").order("name")
      : suppliers;
    for (const result of [customersPlain, projects, supplierRows]) {
      if (result.error) return jsonError(result.error.message, 400);
    }
    let groups = groupsFirst;
    if (groups.error && missingSql(groups.error.message)) {
      return NextResponse.json({
        customers: customersPlain.data || [],
        projects: projects.data || [],
        suppliers: supplierRows.data || [],
        groups: [],
        ticks: [],
        items: [],
        quotes: [],
        ratesHidden: !showRates,
        sql: SQL_HINT,
      });
    }
    if (groups.error) return jsonError(groups.error.message, 400);
    if (!(groups.data || []).length) {
      await gate.supabase.from("catalog_groups").insert(SEED_GROUPS);
      groups = await gate.supabase.from("catalog_groups").select("id, kind, name, sort_no").order("sort_no");
    }
    const [ticks, items, quotes] = await Promise.all([
      gate.supabase.from("supplier_customers").select("supplier_id, customer_id"),
      gate.supabase.from("catalog_items").select("id, supplier_id, group_id, name, unit, deal, rent_unit").order("name"),
      readPages((start, end) => gate.supabase.from("catalog_quotes").select("id, item_id, price, note, photo_1, photo_2, quoted_on, created_at").order("quoted_on", { ascending: false }).order("created_at", { ascending: false }).range(start, end)),
    ]);
    for (const result of [ticks, items, quotes]) {
      if (result.error) return jsonError(missingSql(result.error.message) ? SQL_HINT : result.error.message, 400);
    }
    return NextResponse.json({
      customers: (customersPlain.data || []) as Pick<CustomerRow, "id" | "name" | "address" | "phone" | "site_lat" | "site_lng" | "clock_radius_m" | "map_url">[],
      projects: projects.data || [],
      suppliers: (supplierRows.data || []) as SupplierRow[],
      groups: (groups.data || []) as CatalogGroupRow[],
      ticks: (ticks.data || []) as SupplierCustomerRow[],
      items: (items.data || []) as CatalogItemRow[],
      quotes: ((quotes.data || []) as CatalogQuoteRow[]).map((row) => hideMoneyFields(row, ["price"], showRates)),
      ratesHidden: !showRates,
    });
  } catch (err) {
    return fail(err, "Không tải được sổ nhà cung cấp.");
  }
}

export async function POST(request: Request) {
  const gate = await officeWrite();
  if (!gate.user || !gate.supabase) return gate.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const kind = String(body?.kind || "");
  try {
    if (kind === "supplier") {
      const name = String(body?.name || "").trim();
      if (!name) return jsonError("Nhập tên nhà cung cấp.", 400);
      const row = {
        name,
        tax_code: String(body?.tax_code || "").trim() || null,
        phone: String(body?.phone || "").trim() || null,
        trade: String(body?.trade || "").trim() || null,
        address: String(body?.address || "").trim() || null,
        area: String(body?.area || "").trim() || null,
        map_url: String(body?.map_url || "").trim() || null,
        note: String(body?.note || "").trim() || null,
      };
      const id = String(body?.id || "");
      let savedId = id;
      if (id) {
        const updated = await gate.supabase.from("suppliers").update(row).eq("id", id);
        if (updated.error) return jsonError(missingSql(updated.error.message) ? SQL_HINT : updated.error.message, 400);
      } else {
        const inserted = await gate.supabase.from("suppliers").insert(row).select("id").single();
        if (inserted.error) return jsonError(missingSql(inserted.error.message) ? SQL_HINT : inserted.error.message, 400);
        savedId = (inserted.data as { id: string }).id;
      }
      const customerIds = Array.isArray(body?.customer_ids) ? body.customer_ids.map((value) => String(value)).filter(Boolean) : [];
      const cleared = await gate.supabase.from("supplier_customers").delete().eq("supplier_id", savedId);
      if (cleared.error) return jsonError(missingSql(cleared.error.message) ? SQL_HINT : cleared.error.message, 400);
      if (customerIds.length) {
        const ticks = await gate.supabase.from("supplier_customers").insert(customerIds.map((customer_id) => ({ supplier_id: savedId, customer_id })));
        if (ticks.error) return jsonError(missingSql(ticks.error.message) ? SQL_HINT : ticks.error.message, 400);
      }
      return NextResponse.json({ id: savedId });
    }
    if (kind === "group") {
      const name = String(body?.name || "").trim();
      const groupKind = String(body?.group_kind || "") === "may_moc" ? "may_moc" : "vat_lieu";
      if (!name) return jsonError("Nhập tên hạng mục.", 400);
      const inserted = await gate.supabase.from("catalog_groups").insert({ kind: groupKind, name, sort_no: 99 }).select("id").single();
      if (inserted.error) return jsonError(missingSql(inserted.error.message) ? SQL_HINT : inserted.error.message, 400);
      return NextResponse.json({ id: (inserted.data as { id: string }).id });
    }
    if (kind === "item") {
      const name = String(body?.name || "").trim();
      const supplierId = String(body?.supplier_id || "");
      const groupId = String(body?.group_id || "");
      if (!name || !supplierId || !groupId) return jsonError("Chọn nhà cung cấp, hạng mục và tên món.", 400);
      const deal = String(body?.deal || "") === "thue" ? "thue" : "ban";
      const inserted = await gate.supabase.from("catalog_items").insert({
        supplier_id: supplierId,
        group_id: groupId,
        name,
        unit: String(body?.unit || "").trim() || null,
        deal,
        rent_unit: deal === "thue" ? String(body?.rent_unit || "").trim() || null : null,
      }).select("id").single();
      if (inserted.error) return jsonError(missingSql(inserted.error.message) ? SQL_HINT : inserted.error.message, 400);
      return NextResponse.json({ id: (inserted.data as { id: string }).id });
    }
    if (kind === "quote") {
      const itemId = String(body?.item_id || "");
      const note = String(body?.note || "").trim();
      const price = Number(body?.price);
      if (!itemId) return jsonError("Chọn dòng hàng.", 400);
      if (!Number.isFinite(price) || price < 0) return jsonError("Nhập giá.", 400);
      if (!note) return jsonError("Nhập ghi chú.", 400);
      const photos = Array.isArray(body?.photos) ? body.photos.map((value) => String(value)).filter(Boolean).slice(0, 2) : [];
      const inserted = await gate.supabase.from("catalog_quotes").insert({
        item_id: itemId,
        price,
        note,
        photo_1: photos[0] || null,
        photo_2: photos[1] || null,
        quoted_on: String(body?.quoted_on || "").slice(0, 10) || new Date().toISOString().slice(0, 10),
        created_by: gate.user.id,
      }).select("id").single();
      if (inserted.error) return jsonError(missingSql(inserted.error.message) ? SQL_HINT : inserted.error.message, 400);
      return NextResponse.json({ id: (inserted.data as { id: string }).id });
    }
    return jsonError("Chọn việc cần lưu.", 400);
  } catch (err) {
    return fail(err, "Không lưu được sổ nhà cung cấp.");
  }
}
