import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const migrations = join(import.meta.dirname, "../../../supabase/migrations");

function sql(name: string) {
  return readFileSync(join(migrations, name), "utf8");
}

test("file hồ sơ vào cổng tạo project_staff trước khi gắn quyền đọc", () => {
  const text = sql("20261220160000_site_papers.sql");
  const createAt = text.indexOf("create table if not exists public.project_staff");
  const policyAt = text.indexOf("project_staff_read_safety");
  assert.ok(createAt >= 0, "thiếu tạo bảng project_staff");
  assert.ok(policyAt > createAt, "phải tạo project_staff trước policy");
});

test("file khóa quyền xóa policy đọc mở và đóng bucket ảnh", () => {
  const text = sql("20261222120000_lock_access.sql");
  assert.match(text, /drop policy if exists prices_read/);
  assert.match(text, /drop policy if exists letters_select/);
  assert.match(text, /drop policy if exists moves_read/);
  assert.match(text, /drop policy if exists move_lines_read/);
  assert.match(text, /drop policy if exists items_read/);
  assert.match(text, /drop policy if exists locations_read/);
  assert.match(text, /drop policy if exists workers_read/);
  assert.match(text, /site-photos/);
  assert.match(text, /public = false/);
  assert.match(text, /measurements_insert/);
  assert.match(text, /has_duty\('thi_cong'\)/);
});

test("file chấm nhân viên tạo bảng lần chấm trước quyền đọc GPS", () => {
  const text = sql("20261224100000_staff_clock.sql");
  const punchAt = text.indexOf("create table if not exists public.staff_punches");
  const gpsAt = text.indexOf("create table if not exists public.staff_punch_gps");
  const gpsPolicy = text.indexOf("staff_punch_gps_admin");
  assert.ok(punchAt >= 0, "thiếu bảng staff_punches");
  assert.ok(gpsAt > punchAt, "phải tạo lần chấm trước bảng GPS");
  assert.ok(gpsPolicy > gpsAt, "phải tạo bảng GPS trước policy admin");
  assert.match(text, /review_status/);
  assert.match(text, /attendance_closes/);
  assert.match(text, /workers_read_own/);
});

test("file sổ khảo giá tạo bảng trước quyền đọc ghi", () => {
  const text = sql("20261224110000_supplier_catalog.sql");
  const groupsAt = text.indexOf("create table if not exists public.catalog_groups");
  const itemsAt = text.indexOf("create table if not exists public.catalog_items");
  const quotesAt = text.indexOf("create table if not exists public.catalog_quotes");
  const policyAt = text.indexOf("catalog_quotes_office");
  assert.ok(groupsAt >= 0, "thiếu bảng catalog_groups");
  assert.ok(itemsAt > groupsAt, "phải tạo hạng mục trước dòng hàng");
  assert.ok(quotesAt > itemsAt, "phải tạo dòng hàng trước lần khảo");
  assert.ok(policyAt > quotesAt, "phải tạo bảng khảo trước policy");
  assert.match(text, /Sắt thép/);
  assert.match(text, /Máy hàn/);
  const run = sql("20261224111000_run_supplier_catalog.sql");
  assert.match(run, /Dán toàn bộ file này/);
  assert.match(run, /catalog_quotes/);
});

test("file nửa ca thêm ghi chú lần chấm và cờ admin sửa", () => {
  const text = sql("20261224120000_clock_credit.sql");
  assert.match(text, /staff_punches add column if not exists note/);
  assert.match(text, /attendance add column if not exists admin_edit/);
  const run = sql("20261224121000_run_clock_credit.sql");
  assert.match(run, /Dán toàn bộ file này/);
  assert.match(run, /admin_edit/);
});

test("file vị trí khách thêm toạ độ nhà máy và khách của lần chấm", () => {
  const text = sql("20261225100000_customer_location.sql");
  assert.match(text, /customers add column if not exists site_lat/);
  assert.match(text, /customers add column if not exists site_lng/);
  assert.match(text, /clock_radius_m/);
  assert.match(text, /staff_punches add column if not exists customer_id/);
  assert.match(text, /customers_update_office/);
  assert.match(text, /grant select, insert, update on public.customers/);
  const run = sql("20261225101000_run_customer_location.sql");
  assert.match(run, /Dán toàn bộ file này/);
  assert.match(run, /site_lat/);
  assert.match(run, /grant select, insert, update on public.customers/);
});

test("file chép báo giá sang dự toán chỉ chạy sau triển khai và giữ đơn giá", () => {
  const text = sql("20261225120000_copy_quote_boq.sql");
  assert.match(text, /finding_id/);
  assert.match(text, /copy_quote_to_boq/);
  assert.match(text, /trien_khai/);
  assert.match(text, /security definer/);
  assert.match(text, /is_survey_manager/);
  assert.match(text, /exists \(select 1 from public.boq_items where project_id = pid\)/);
  assert.match(text, /grant execute on function public.copy_quote_to_boq/);
  const run = sql("20261225121000_run_copy_quote_boq.sql");
  assert.match(run, /Dán toàn bộ file này/);
  assert.match(run, /copy_quote_to_boq/);
  assert.match(run, /grant execute on function public.copy_quote_to_boq/);
});

test("file ảnh yêu cầu thêm hai cột ảnh trên staff_claims", () => {
  const text = sql("20261227200000_claim_photo.sql");
  assert.match(text, /staff_claims add column if not exists photo_1/);
  assert.match(text, /staff_claims add column if not exists photo_2/);
  const run = sql("20261227201000_run_claim_photo.sql");
  assert.match(run, /Dán toàn bộ file này/);
  assert.match(run, /photo_1/);
  assert.match(run, /photo_2/);
  assert.match(run, /staff_claims_one_active_ot/);
  assert.match(run, /staff_claim_photos_ok/);
  assert.match(run, /status in \('cho', 'nhan'\)/);
  assert.match(run, /cham-cong/);
  assert.match(run, /site_photos_read/);
  assert.equal(run.includes("https://%/"), false);
});

test("file đơn nghỉ tạo bảng, khóa quyền, chặn tháng đã chốt", () => {
  const text = sql("20261228100000_leave_requests.sql");
  const createAt = text.indexOf("create table if not exists public.leave_requests");
  const rlsAt = text.indexOf("alter table public.leave_requests enable row level security");
  assert.ok(createAt >= 0, "thiếu bảng leave_requests");
  assert.ok(rlsAt > createAt, "phải bật RLS sau khi tạo bảng");
  assert.match(text, /'phep_nam', 'hieu_hy', 'om', 'khong_luong', 'nghi_bu'/);
  assert.match(text, /part = 'ca_ngay' or date_from = date_to/);
  assert.match(text, /reason <> 'nghi_bu' or date_from = date_to/);
  assert.match(text, /attendance_closes/);
  assert.match(text, /leave_requests_guard/);
  assert.match(text, /has_duty\('nhan_su'\)/);
  assert.match(text, /has_duty\('duyet_cong'\)/);
  assert.match(text, /profile_id = auth\.uid\(\)/);
  assert.match(text, /new\.note is distinct from old\.note/);
  assert.match(text, /new\.review_note is distinct from old\.review_note/);
  const run = sql("20261228101000_run_leave_requests.sql");
  assert.match(run, /Dán toàn bộ file này/);
  assert.equal(run.slice(run.indexOf("create table")), text.slice(text.indexOf("create table")));
});

test("file quyền đọc lương mở đủ bảng cho tính lương, chốt lương và kế toán", () => {
  const text = sql("20261228150000_payroll_read.sql");
  assert.match(text, /create or replace function public\.can_read_payroll\(\)/);
  for (const duty of ["nhan_su", "ke_toan", "ke_toan_truong", "tinh_luong", "chot_luong"]) {
    assert.match(text, new RegExp(`has_duty\\('${duty}'\\)`));
  }
  for (const table of ["workers", "pay_terms", "pay_adjustments", "pay_posts", "attendance", "pay_month_inputs", "staff_claims", "comp_rest", "leave_requests"]) {
    assert.match(text, new RegExp(`on public\\.${table} for select`), `thiếu quyền đọc ${table}`);
  }
  assert.equal(text.match(/for (all|insert|update|delete)/g)?.length, 1, "chỉ mở thêm quyền ghi kỳ lương");
  const runs = text.slice(text.indexOf("create policy pay_runs_write"));
  assert.match(runs, /on public\.pay_runs for all/);
  for (const duty of ["tinh_luong", "chot_luong", "nhan_su", "ke_toan_truong"]) assert.match(runs, new RegExp(`has_duty\\('${duty}'\\)`));
  assert.match(runs, /with check[\s\S]*locked = false/, "nhân sự và kế toán trưởng không được tự khóa kỳ");
  const run = sql("20261228151000_run_payroll_read.sql");
  assert.match(run, /Dán toàn bộ file này/);
  assert.equal(run.slice(run.indexOf("create or replace")), text.slice(text.indexOf("create or replace")));
});

test("file sửa hệ thống mới thêm cột kind trước khi cập nhật loại giấy", () => {
  const text = sql("20261220170000_fix_new_systems.sql");
  const addAt = text.indexOf("add column if not exists kind");
  const updateAt = text.indexOf("update public.worker_safety");
  const createAt = text.indexOf("create table if not exists public.project_staff");
  const policyAt = text.indexOf("project_staff_read_safety");
  assert.ok(addAt >= 0, "thiếu thêm cột kind");
  assert.ok(updateAt > addAt, "phải thêm cột kind trước khi update");
  assert.ok(createAt >= 0, "thiếu tạo bảng project_staff");
  assert.ok(policyAt > createAt, "phải tạo project_staff trước policy");
});
