import { mapPoint } from "./supplier-catalog.ts";

const LOCATION_SQL = "20261225101000_run_customer_location.sql";

export function missingLocation(message: string) {
  return /site_lat|site_lng|clock_radius_m|map_url/i.test(message)
    || (/schema cache|column/i.test(message) && /site_lat|site_lng|clock_radius_m|map_url|customers/i.test(message));
}

export function missingCustomerTable(message: string) {
  return /relation ["']?customers["']? does not exist|could not find the table ['"]?public\.customers/i.test(message);
}

export function wantsLocation(patch: { site_lat: number | null; site_lng: number | null; map_url: string | null; clock_radius_m: number }) {
  return patch.site_lat != null || patch.site_lng != null || Boolean(patch.map_url) || patch.clock_radius_m !== 300;
}

export function locationSqlHint(columnsMissing: boolean) {
  if (!columnsMissing) return "";
  return `Chưa chạy file SQL vị trí nhà máy khách. Dán file ${LOCATION_SQL} trên Supabase rồi tải lại. Quản lý cần file này mới lưu được khách cũ.`;
}

export function directoryWriteError(message: string) {
  if (missingLocation(message)) return `Chưa chạy file SQL vị trí nhà máy khách trên Supabase. Dán file ${LOCATION_SQL} rồi tải lại.`;
  if (/row-level security|permission denied/i.test(message)) {
    return `Chưa mở quyền sửa khách hàng. Dán file ${LOCATION_SQL} trên Supabase rồi thử lại.`;
  }
  if (missingCustomerTable(message)) return "Chưa chạy file SQL kho dữ liệu trên Supabase.";
  return message;
}

export function patchCustomerResult(input: { id: string; found: boolean; updatedIds: string[] }) {
  if (!input.found) return "Không thấy khách hàng.";
  if (!input.updatedIds.includes(input.id)) {
    return `Không sửa được khách hàng. Chạy file SQL ${LOCATION_SQL} để mở quyền sửa, rồi thử lại.`;
  }
  return null;
}

export function savedLocationResult(
  patch: { site_lat: number | null; site_lng: number | null },
  saved: { site_lat?: number | null; site_lng?: number | null } | null,
) {
  if (patch.site_lat == null || patch.site_lng == null) return null;
  if (saved?.site_lat == null || saved?.site_lng == null) return "Chưa lưu được vị trí nhà máy.";
  return null;
}

export function customerPatchError(
  body: { site_lat?: unknown; site_lng?: unknown } | null,
  patch: { site_lat: number | null; site_lng: number | null },
) {
  const latText = body?.site_lat == null ? "" : String(body.site_lat).trim();
  const lngText = body?.site_lng == null ? "" : String(body.site_lng).trim();
  if ((latText && patch.site_lat == null) || (lngText && patch.site_lng == null)) return "Tọa độ nhà máy không hợp lệ.";
  if ((patch.site_lat == null) !== (patch.site_lng == null)) return "Nhập đủ vĩ độ và kinh độ nhà máy.";
  return null;
}

export function fillFactoryPoint(input: { site_lat: number | null; site_lng: number | null; map_url?: string | null }) {
  if (input.site_lat != null && input.site_lng != null) {
    return { site_lat: input.site_lat, site_lng: input.site_lng };
  }
  const point = mapPoint(input.map_url);
  if (!point) return { site_lat: input.site_lat, site_lng: input.site_lng };
  return { site_lat: point.lat, site_lng: point.lng };
}

export function coord(value: unknown, kind: "lat" | "lng") {
  if (value == null || value === "") return null;
  const next = Number(value);
  if (!Number.isFinite(next)) return null;
  if (kind === "lat" && (next < -90 || next > 90)) return null;
  if (kind === "lng" && (next < -180 || next > 180)) return null;
  return next;
}
