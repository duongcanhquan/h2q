import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "../..");

function read(path: string) {
  return readFileSync(join(root, path), "utf8");
}

function walk(dir: string, acc: string[] = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, acc);
    else if (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) acc.push(path);
  }
  return acc;
}

test("màn hình không còn tiêu đề và mô tả lặp lại tên menu", () => {
  const shell = read("components/layout/AppShell.tsx");
  assert.equal(shell.includes("page-head__title"), false);
  assert.equal(shell.includes("page-head__desc"), false);

  const pages = walk(join(root, "app")).filter((path) => path.endsWith("page.tsx"));
  for (const path of pages) {
    const text = readFileSync(path, "utf8");
    assert.equal(text.includes("subtitle="), false, path);
  }

  const gate = read("components/manage/GateBoard.tsx");
  assert.equal(gate.includes("Giấy tờ ghi để theo dõi"), false);
  assert.equal(gate.includes("Thiếu giấy không chặn"), false);
});

test("thanh điện thoại có nút chấm công", () => {
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /PHONE_TABS[\s\S]*href: "\/attendance"/);
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /clockAction/);
  assert.equal(mine.includes("Tăng ca"), true);
  assert.match(mine, /Chọn khách hàng/);
  assert.equal(mine.includes("Chọn nhà máy"), false);
  assert.equal(mine.includes("<select"), false);
  const catalog = read("components/manage/CatalogDesk.tsx");
  assert.match(catalog, /Chọn khách/);
  assert.match(catalog, /Tìm món hoặc nhà cung cấp/);
  assert.equal(catalog.includes("Vật liệu"), true);
  const month = read("components/manage/MonthClock.tsx");
  assert.match(month, /pack\?\.closed/);
  assert.match(month, /canVeto=\{Boolean\(pack\?\.canVeto\) && !pack\?\.closed\}/);
});

test("điện thoại chọn xong thì thu danh sách, còn nút đổi", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /Đổi khách hàng/);
  assert.equal(mine.includes("Đổi nhà máy"), false);
  const catalog = read("components/manage/CatalogDesk.tsx");
  assert.match(catalog, /Đổi khách/);
  const time = read("components/manage/TimeBoard.tsx");
  assert.match(time, /Đổi khách/);
  assert.match(time, /max-lg:hidden/);
  const grid = read("components/projects/ProjectGrid.tsx");
  assert.match(grid, /Đổi khách/);
  const day = read("components/report/DayPicker.tsx");
  assert.match(day, /Tìm công trình/);
});

test("điện thoại bấm chọn, không dùng ô sổ khó", () => {
  const site = read("components/report/SiteDay.tsx");
  assert.equal(site.includes("<select"), false);
  assert.match(site, /Thời tiết/);
  const office = read("components/manage/ProjectOffice.tsx");
  assert.match(office, /Đổi khách/);
  assert.match(office, /max-lg:hidden/);
  const gate = read("components/manage/GateBoard.tsx");
  assert.equal(gate.includes("<select"), false);
  assert.match(gate, /Đổi công trình/);
  const quote = read("components/manage/QuoteBoard.tsx");
  assert.equal(quote.includes("<select"), false);
  const stock = read("components/manage/StockBoard.tsx");
  assert.equal(stock.includes("<select"), false);
  const control = read("components/manage/ControlBoard.tsx");
  assert.equal(control.includes("<select"), false);
  const cash = read("components/manage/CashBoard.tsx");
  assert.equal(cash.includes("<select"), false);
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /href: "\/supply"/);
  assert.match(shell, /href: "\/quotes"/);
  const day = read("components/report/DayPicker.tsx");
  assert.match(day, /projects\.length === 1/);
  const overview = read("components/admin/SystemBoard.tsx");
  assert.match(overview, /foldSearch/);
  const month = read("app/api/attendance/month/route.ts");
  assert.match(month, /foldSearch/);
  const catalog = read("components/manage/CatalogDesk.tsx");
  assert.match(catalog, /Thêm nhà cung cấp/);
  const catalogApi = read("app/api/registers/catalog/route.ts");
  assert.match(catalogApi, /address, area, map_url/);
  const choice = read("components/ui/ChoiceButtons.tsx");
  assert.match(choice, /useEffect/);
  assert.match(choice, /previous/);
  assert.equal(site.includes("Lưu ngày công trường này"), false);
  assert.match(site, /mode !== \"xong\"/);
  const grid = read("components/projects/ProjectGrid.tsx");
  assert.match(grid, /foldSearch/);
  const rail = read("components/projects/ProjectRail.tsx");
  assert.match(rail, /foldSearch/);
  const ledger = read("components/manage/LedgerBoard.tsx");
  assert.match(ledger, /foldSearch/);
  assert.match(catalog, /Sửa nhà/);
});

test("tháng của tôi chỉ tải khi bấm nút", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /Tháng của tôi/);
  assert.match(mine, /showMonth/);
  assert.match(mine, /month=1/);
  assert.equal(mine.includes("/api/attendance/mine?period="), false);
  const mineApi = read("app/api/attendance/mine/route.ts");
  assert.match(mineApi, /searchParams.get\("month"\) === "1"/);
  assert.match(mineApi, /if \(wantMonth\)/);
});

test("màn chấm công điện thoại chữ to, nút to, ít chữ", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /min-h-20/);
  assert.match(mine, /text-2xl/);
  assert.match(mine, /text-5xl/);
  assert.equal(mine.includes("Giờ hiện tại"), false);
  assert.equal(mine.includes("Sẵn sàng chấm"), false);
  assert.match(mine, /monthBusy/);
  assert.match(mine, /Đang tải/);
});

test("nửa ca hiện ghi chú, tháng của tôi và nút chấm đúng công", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /Ghi chú tan ca/);
  assert.match(mine, /Tháng của tôi/);
  assert.match(mine, /noteRequired/);
  assert.equal(mine.includes("Chấm đúng công"), false);
  assert.equal(mine.includes("Sửa công"), false);
  const month = read("components/manage/MonthClock.tsx");
  assert.match(month, /Chấm đúng công/);
  assert.match(month, /Sửa công/);
  assert.match(month, /Nửa ngày/);
  const time = read("components/manage/TimeBoard.tsx");
  assert.match(time, /Ghi chú tan ca/);
  assert.match(time, /noteRequired/);
  const mineApi = read("app/api/attendance/mine/route.ts");
  assert.match(mineApi, /noteRequired/);
  assert.match(mineApi, /monthOf/);
  const monthApi = read("app/api/attendance/month/route.ts");
  assert.match(monthApi, /kind === "credit"/);
  assert.match(monthApi, /Chỉ admin hệ thống mới sửa công/);
  const workerApi = read("app/api/attendance/route.ts");
  assert.match(workerApi, /shiftCredit/);
  assert.match(workerApi, /noteRequired/);
});

test("kho dữ liệu cài vị trí nhà máy khách để so điểm danh và nhà cung cấp", () => {
  const directory = read("components/admin/DirectoryBoard.tsx");
  assert.match(directory, /Vị trí nhà máy/);
  assert.match(directory, /site_lat/);
  assert.match(directory, /site_lng/);
  assert.match(directory, /clock_radius_m/);
  assert.match(directory, /Chọn để sửa địa chỉ/);
  assert.match(directory, /Tìm khách hàng cũ/);
  assert.match(directory, /gpsLoading/);
  assert.match(directory, /disabled=\{saving \|\| gpsLoading\}/);
  const api = read("app/api/directory/route.ts");
  assert.match(api, /site_lat/);
  assert.match(api, /PATCH/);
  assert.match(api, /locationSqlHint/);
  assert.match(api, /missingLocation\(customers\.error\.message\)/);
  assert.equal(/customers\.error && \(missingLocation[\s\S]{0,80}schema cache\|column/.test(api), false);
  assert.match(directory, /Đã lưu vị trí nhà máy/);
  assert.equal(read("lib/construction/directory-customer.ts").includes("Vẫn sửa được"), false);
  const catalog = read("components/manage/CatalogDesk.tsx");
  assert.match(catalog, /site_lat/);
  assert.match(catalog, /Cách nhà máy/);
  assert.match(directory, /mapPoint/);
  assert.match(api, /fillFactoryPoint/);
});

test("điện thoại nút to, chấm công theo khách hàng, tháng chốt thì khóa", () => {
  const css = read("app/globals.css");
  assert.match(css, /@media \(max-width: 1023px\)[\s\S]*\.btn[\s\S]*min-height:\s*48px/);
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /phone-bar[\s\S]*min-h-16/);
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /project_id/);
  const mineApi = read("app/api/attendance/mine/route.ts");
  assert.match(mineApi, /clockCustomers/);
  assert.match(mineApi, /customer_id/);
  assert.match(mineApi, /eq\("worker_id", worker\.id\)\.eq\("work_date", today\)/);
  assert.match(mineApi, /eq\("project_id"/);
  const workerApi = read("app/api/attendance/route.ts");
  assert.match(workerApi, /attendance_closes/);
  const month = read("components/manage/MonthClock.tsx");
  assert.match(month, /min-h-12 w-full/);
  const time = read("components/manage/TimeBoard.tsx");
  assert.match(time, /17:00/);
  assert.match(time, /16:00/);
  assert.match(time, /11:30/);
  const change = read("components/manage/ChangeBoard.tsx");
  assert.equal(change.includes("min-h-9"), false);
  const quote = read("components/manage/QuoteBoard.tsx");
  assert.equal(quote.includes("min-h-9"), false);
});

test("nút điện thoại bấm như app thuần: đủ lớn, không co, hàng đầy chiều ngang", () => {
  const css = read("app/globals.css");
  assert.match(css, /@media \(max-width: 1023px\)[\s\S]*main button[\s\S]*min-height:\s*48px/);
  assert.match(css, /@media \(max-width: 1023px\)[\s\S]*button:not\(:disabled\):active[\s\S]*transform:\s*none/);
  assert.match(css, /@media \(max-width: 1023px\)[\s\S]*button:not\(:disabled\):active[\s\S]*opacity:\s*0\.72/);
  assert.match(css, /@media \(max-width: 1023px\)[\s\S]*\.phone-actions[\s\S]*flex-direction:\s*column/);
  assert.match(css, /@media \(max-width: 1023px\)[\s\S]*\.phone-chips[\s\S]*overflow-x:\s*auto/);
  assert.match(css, /@media \(max-width: 1023px\)[\s\S]*\.phone-chips > button[\s\S]*min-height:\s*48px/);
  assert.equal(css.includes(":has(> button)"), false);
  assert.equal(css.includes(":has(> button:nth-child(4))"), false);
  assert.match(css, /@media \(max-width: 1023px\)[\s\S]*button\.underline[\s\S]*text-decoration:\s*none/);
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /page-head hidden lg:block/);
  const rules = read("components/rules/RulesBoard.tsx");
  assert.match(rules, /btn btn-primary min-h-12 w-full/);
  const quote = read("components/survey/PackageQuoteBoard.tsx");
  assert.equal(quote.includes("underline"), false);
  const desk = read("components/manage/ProjectDesk.tsx");
  assert.equal(desk.includes("underline"), false);
});

test("khảo sát của sổ chỉ đọc, chép dự toán đi đường POST sau triển khai", () => {
  const pack = read("app/api/projects/[id]/survey-pack/route.ts");
  const getAt = pack.indexOf("export async function GET");
  const postAt = pack.indexOf("export async function POST");
  assert.ok(getAt >= 0 && postAt > getAt);
  assert.equal(pack.slice(getAt, postAt).includes("copyQuoteToBoq"), false);
  assert.match(pack.slice(postAt), /copyQuoteToBoq/);
  assert.match(pack, /status", "trien_khai"/);
  const copy = read("lib/data/surveys.ts");
  assert.match(copy, /rpc\("copy_quote_to_boq"/);
  assert.equal(copy.includes("from(\"boq_items\").insert"), false);
  const desk = read("components/manage/ProjectDesk.tsx");
  assert.match(desk, /survey-pack`, \{ method: "POST"/);
  assert.equal(desk.includes("throw new ApiError(copyBody.message"), false);
});

test("máy tính xem chấm công theo bảng cột, điện thoại giữ thẻ", () => {
  const month = read("components/manage/MonthClock.tsx");
  assert.match(month, /<table/);
  assert.match(month, /Người/);
  assert.match(month, /Ngày/);
  assert.match(month, /Khách/);
  assert.match(month, />Vào</);
  assert.match(month, />Ra</);
  assert.match(month, />Công</);
  assert.match(month, /hidden lg:block/);
  assert.match(month, /lg:hidden/);
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /<table/);
  assert.match(mine, />Ngày</);
  assert.match(mine, />Vào</);
  assert.match(mine, />Ra</);
  assert.match(mine, />Công</);
});

test("đổi khách trong ngày không mở lại lần vào ca", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /const done = punches\.map/);
  assert.equal(mine.includes("const done = sitePunches.map"), false);
  assert.match(mine, /punches\.map\(\(row\) =>/);
  assert.equal(mine.includes("sitePunches.map((row) =>"), false);
  const mineApi = read("app/api/attendance/mine/route.ts");
  assert.match(mineApi, /nextPunch\(prior\.map/);
  assert.match(mineApi, /nextPunch\(rows\.map/);
  assert.equal(mineApi.includes("nextPunch(siteRows.map"), false);
  assert.match(mineApi, /eq\("worker_id", worker\.id\)\.eq\("work_date", today\)/);
  assert.match(mineApi, /eq\("worker_id", workerId\)\.eq\("work_date", workDate\)/);
  const monthApi = read("app/api/attendance/month/route.ts");
  assert.match(monthApi, /\$\{row\.worker_id\}\|\$\{String\(row\.work_date\)\.slice\(0, 10\)\}/);
  assert.equal(monthApi.includes("${row.worker_id}|${row.work_date}|${row.project_id}"), false);
});

test("tổng kết tháng lấy ngày công theo trạng thái đã tính lại", () => {
  const monthApi = read("app/api/attendance/month/route.ts");
  assert.match(monthApi, /present: status !== "Vắng"/);
  const workerApi = read("app/api/attendance/route.ts");
  const getAt = workerApi.indexOf("export async function GET");
  const postAt = workerApi.indexOf("export async function POST");
  assert.ok(getAt >= 0 && postAt > getAt);
  assert.match(workerApi.slice(getAt, postAt), /shiftCredit/);
});

test("tháng chấm công đối chiếu GPS nhà máy với GPS check-in", () => {
  const monthApi = read("app/api/attendance/month/route.ts");
  assert.match(monthApi, /gpsMark/);
  assert.match(monthApi, /site_lat/);
  assert.match(monthApi, /map_url/);
  assert.match(monthApi, /lat, lng, accuracy/);
  const mineApi = read("app/api/attendance/mine/route.ts");
  assert.match(mineApi, /map_url/);
  assert.match(mineApi, /mapPoint/);
  const month = read("components/manage/MonthClock.tsx");
  assert.match(month, /gpsMeters/);
  assert.match(month, /Lệch/);
  assert.equal(month.includes("Đối chiếu nhà máy"), false);
  assert.equal(month.includes("check-in"), false);
  assert.match(month, /row\.note/);
});

test("tự chấm hỏi xác nhận bằng tên người trước khi ghi công", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /clockCheer/);
  assert.match(mine, /Xác nhận/);
  assert.match(mine, /Quay lại/);
  assert.match(mine, /full_name/);
});

test("nhãn ô và đề mục dùng màu cam đậm", () => {
  const css = read("app/globals.css");
  assert.match(css, /\.field-label/);
  assert.match(css, /\.section-title/);
  assert.match(css, /#c2410c|#C2410C|#9a3412|#9A3412/);
});
