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
  assert.equal(mine.includes("Tăng ca"), false);
  assert.match(mine, /Đăng ký làm thêm/);
  assert.match(mine, /Đăng ký làm thêm hôm nay/);
  assert.match(mine, /Yêu cầu sửa đổi/);
  assert.match(mine, /Ảnh minh chứng/);
  assert.match(mine, /Yêu cầu của tôi/);
  assert.match(mine, /Địa điểm làm việc/);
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
  assert.match(mine, /Đổi địa điểm/);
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

test("tháng của tôi nằm trong tab và tải theo tháng", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /Tháng của tôi/);
  assert.match(mine, /Tháng của tôi/);
  assert.match(mine, /month=1/);
  assert.equal(mine.includes("/api/attendance/mine?period="), false);
  const boot = mine.slice(mine.indexOf("useEffect(() =>"), mine.indexOf("function choose"));
  assert.equal(boot.includes("loadMonth"), false);
  assert.match(mine, /setPane/);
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
  assert.match(monthApi, /Chỉ người duyệt công mới sửa công/);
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

test("điện thoại hiện đủ, viền rõ, nút đầy hàng, chấm công không bị thanh công trình che", () => {
  const css = read("app/globals.css");
  assert.match(css, /--line:\s*#e2e8f0/);
  assert.equal(css.includes("--line: rgba(255, 255, 255, 0.66)"), false);
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /Chưa có lần chấm hôm nay/);
  assert.equal(mine.includes('hidden text-sm text-slate-500 lg:block">Chưa có lần chấm hôm nay'), false);
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /pathname === "\/attendance"/);
  assert.match(shell, /ProjectRail/);
  const people = read("components/manage/PeopleBoard.tsx");
  assert.match(people, /phone-actions/);
  assert.match(people, /Tính lương/);
  assert.match(people, /btn btn-primary min-h-12 w-full/);
  const month = read("components/manage/MonthClock.tsx");
  assert.match(month, /phone-actions|min-h-12 w-full/);
  const confirm = read("components/ui/ConfirmHost.tsx");
  assert.match(confirm, /text-\[#111111\]/);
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

test("phân quyền chia khu Hệ thống Hiện trường Nhân sự Lương Kế toán", () => {
  const users = read("components/admin/UserAdmin.tsx");
  const duties = read("lib/construction/duties.ts");
  assert.match(users, /Hệ thống/);
  assert.match(users, /DUTY_GROUPS/);
  assert.match(duties, /Hiện trường/);
  assert.match(duties, /Nhân sự/);
  assert.match(duties, /Lương/);
  assert.match(duties, /Kế toán/);
  assert.match(users, /item\.detail/);
  assert.match(users, /Superadmin/);
  assert.equal(users.includes("Giám đốc"), false);
});

test("hồ sơ người chia tab Việc Hợp đồng Lương Giấy tờ", () => {
  const people = read("components/manage/PeopleBoard.tsx");
  assert.match(people, /Việc|VIỆC/);
  assert.match(people, /Hợp đồng|HỢP ĐỒNG/);
  assert.match(people, /Giấy tờ|GIẤY TỜ/);
  assert.match(people, /desk-tabs|DeskTabs/);
  assert.match(people, /safety_kind|Thêm giấy/);
  assert.match(people, /Mở khóa/);
});

test("cài đặt lương chia tab Ca Công Làm thêm BHXH Thuế Lễ", () => {
  const setup = read("components/manage/PaySetupBoard.tsx");
  assert.match(setup, /Ca/);
  assert.match(setup, /Công/);
  assert.match(setup, /Làm thêm/);
  assert.match(setup, /BHXH/);
  assert.match(setup, /Thuế/);
  assert.match(setup, /Lễ/);
  assert.match(setup, /Lưu động/);
  assert.match(setup, /taxBrackets|Biểu thuế/);
  const page = read("app/pay-setup/page.tsx");
  assert.match(page, /PaySetupBoard/);
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /\/pay-setup/);
});

test("hồ sơ và lương hiện danh sách theo khối, mở cửa sổ để sửa", () => {
  const people = read("components/manage/PeopleBoard.tsx");
  assert.match(people, /Khối quản trị|khoiLabel|groupPeople/);
  assert.match(people, /Khối kỹ thuật|ky_thuat/);
  assert.match(people, /Khối văn phòng|van_phong/);
  assert.match(people, /Khối công nhân|cong_nhan/);
  assert.match(people, /quan_tri/);
  assert.match(people, /role="dialog"/);
  assert.match(people, /Tính lương/);
  assert.match(people, /Chốt lương/);
  assert.match(people, /Ghi lương vào sổ cái/);
  assert.equal(people.includes("Bước 1"), false);
  assert.equal(people.includes("xl:grid-cols-[minmax(14rem,0.7fr)_minmax(0,1.3fr)]"), false);
  const payroll = read("app/api/payroll/route.ts");
  assert.match(payroll, /quan_tri/);
  assert.match(payroll, /cong_nhan/);
  assert.match(payroll, /isKhoi|resolveKhoi/);
});

test("hồ sơ nhân sự rõ khối, cần xem dạng bảng, popup rộng, có chấm công tháng", () => {
  const people = read("components/manage/PeopleBoard.tsx");
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /Hồ Sơ Nhân Sự/);
  assert.match(people, /Hồ Sơ Nhân Sự/);
  assert.match(people, /Tính lương tháng/);
  assert.match(people, /Chấm công tháng/);
  assert.match(people, /uppercase/);
  assert.match(people, /aria-expanded/);
  assert.match(people, /max-w-6xl|max-w-\[96vw\]/);
  assert.match(people, /Loại/);
  assert.match(people, /Nội dung/);
  assert.match(people, /\/api\/attendance\/month/);
  assert.match(people, /Chốt tháng/);
  assert.match(people, /VIỆC|Việc/);
  assert.match(people, /\/api\/attendance\/claims/);
  assert.match(people, /photo_1/);
  assert.match(people, /fileOpenHref/);
  assert.match(people, /claimPhotoHref/);
  assert.match(people, /Nhận/);
  assert.match(people, /Nghỉ bù/);
  assert.match(people, /<th[^>]*>Công<\/th>/);
  assert.match(people, /canReviewAttendance/);
  assert.match(people, /Sửa đổi/);
  assert.equal(people.includes("Sửa ngày"), false);
  assert.match(people, /thiếu hồ sơ|Thiếu hồ sơ/);
  assert.match(people, /function Sheet\([\s\S]*message/);
  assert.match(people, /Lưu hồ sơ người này/);
  assert.match(people, /Đóng cửa sổ này/);
  assert.match(people, /Đã lưu hồ sơ/);
  assert.match(people, /Đã lưu tháng/);
  const payrollSave = read("app/api/payroll/route.ts");
  assert.match(payrollSave, /Đã lưu hồ sơ/);
  assert.match(payrollSave, /Đã lưu tháng/);
  const monthClock = read("components/manage/MonthClock.tsx");
  assert.match(monthClock, /Sửa đổi/);
  assert.equal(monthClock.includes("Sửa ngày"), false);
  const page = read("app/people/page.tsx");
  assert.match(page, /Hồ Sơ Nhân Sự/);
  const cash = read("components/manage/MoneyDesk.tsx");
  assert.match(cash, /Tính lương tháng/);
});

test("tổng kết tháng nhân viên một dòng một người và tải Excel", () => {
  const month = read("components/manage/MonthClock.tsx");
  assert.match(month, /staffSummary/);
  assert.match(month, /Tải Excel/);
  assert.match(month, /Chờ duyệt/);
  assert.match(month, /Nghỉ bù/);
  assert.match(month, /desk-tabs|role="tablist"|DeskTabs/);
  const xlsx = read("app/api/attendance/month/xlsx/route.ts");
  assert.match(xlsx, /Thứ/);
  assert.match(xlsx, /Dự án/);
  assert.match(xlsx, /Trạng thái duyệt/);
});

test("chấm công điện thoại vào sẵn, tab rõ, tháng bấm ngày để đề xuất", () => {
  const login = read("components/auth/LoginForm.tsx");
  const home = read("app/page.tsx");
  const proxy = read("proxy.ts");
  const desk = read("components/manage/ClockDesk.tsx");
  const mine = read("components/manage/MineClock.tsx");
  const css = read("app/globals.css");
  const mineApi = read("app/api/attendance/mine/route.ts");
  assert.match(login, /\/attendance/);
  assert.match(home, /\/attendance/);
  assert.match(proxy, /\/attendance/);
  assert.match(proxy, /set\("next", "\/attendance"\)/);
  assert.equal(proxy.includes('pathname === "/" ? "/attendance" : pathname'), false);
  const manifest = readFileSync(join(root, "../public/manifest.webmanifest"), "utf8");
  assert.match(manifest, /"start_url":\s*"\/attendance"/);
  assert.equal(manifest.includes("/overview"), false);
  const rules = read("components/rules/RulesBoard.tsx");
  assert.match(rules, /href="\/attendance"[^>]*>Vào hệ thống/);
  assert.equal(rules.includes('href="/overview"'), false);
  assert.match(mine, /if \(ok && !remembered\) void warmClock\(\)/);
  assert.match(mine, /geoChecked && !geoReady/);
  assert.match(mine, /playClockThanks\(kind/);
  assert.match(mine, /const fresh = await captureClock\(\);\s*if \(!fresh\.ok\)/);
  assert.match(mine, /lat: fresh\.lat,/);
  assert.match(mine, /bật Vị trí trong cài đặt máy, rồi Cho phép trình duyệt/);
  assert.equal(/!choosing \? \([\s\S]{0,500}bật Vị trí trong cài đặt máy/.test(mine), false);
  const geoHook = read("hooks/useGeolocation.ts");
  assert.match(geoHook, /preciseTimeoutMs\(phoneScreen\(\)\)/);
  assert.match(geoHook, /timeout = precise \? 12_000 : 8_000/);
  assert.match(geoHook, /takeClockFix\(/);
  assert.match(geoHook, /catch \{[\s\S]*"khong_bat"/);
  const directory = read("components/admin/DirectoryBoard.tsx");
  assert.match(directory, /capture\(true\)/);
  assert.match(mine, /hidden[^"]*lg:block/);
  assert.equal(mine.includes("void load();\n      void capture(true);"), false);
  assert.match(login, /afterLoginPath/);
  assert.match(login, /\/attendance/);
  assert.equal(login.includes('router.replace(safeNext(next))'), false);
  assert.match(desk, /clock-tabs/);
  assert.match(desk, /clock-tab/);
  assert.match(mine, /clock-tab/);
  assert.match(css, /\.clock-tabs/);
  assert.match(css, /\.clock-tabs button\.is-on[\s\S]*--on-accent/);
  assert.equal(/\.clock-tabs button\.is-on\s*\{[^}]*color:\s*#fff/.test(css), false);
  assert.match(css, /:not\(\.clock-tab\)/);
  assert.match(mine, /Đổi địa điểm/);
  assert.match(mine, /Yêu cầu sửa đổi/);
  assert.match(mine, /Đăng ký làm thêm/);
  assert.match(mine, /Đăng ký làm thêm hôm nay/);
  assert.match(mine, /Ảnh minh chứng/);
  assert.match(mine, /Làm thêm hôm nay: Chờ duyệt/);
  assert.match(mine, /Làm thêm hôm nay: Đã nhận/);
  assert.match(mine, /dayOtTaken/);
  assert.match(mine, /claimPhotoHref/);
  assert.match(mine, /listed\.ok && paneRef\.current === "cham"/);
  assert.match(mine, /Không tải được yêu cầu làm thêm/);
  assert.match(mine, /claimsReady/);
  assert.match(mine, /finally \{\s*setBusy\(false\);/);
  assert.match(mine, /main \? "btn-secondary min-h-16 text-xl" : "btn-primary min-h-24 text-3xl"/);
  assert.match(mine, /todayInHoChiMinh\(\)\.slice\(0, 7\)/);
  assert.match(mine, /monthSeq\.current \+= 1/);
  assert.match(mine, /claim-photo/);
  assert.match(mine, /Chưa chấm/);
  assert.match(mine, /role="dialog"/);
  assert.equal(mine.includes("Xin làm thêm"), false);
  assert.equal(mine.includes("Xin sửa ngày"), false);
  assert.equal(mine.includes("Chọn khách hàng"), false);
  assert.equal(mine.includes("DeskTabs"), false);
  assert.match(mineApi, /fillMonthDays/);
  assert.match(mine, /if \(!projectId\) \{\s*setPickedDay\(null\);\s*setPane\("cham"\);[\s\S]*void load\(true\);/);
  assert.match(mine, /pickedDay \?[\s\S]*\{message \?/);
  assert.match(mine, /pickedDay \?[\s\S]*\{now\}/);
  assert.match(mine, /mine=1/);
  const claimsApi = read("app/api/attendance/claims/route.ts");
  assert.match(claimsApi, /mineOnly/);
  assert.match(claimsApi, /photo_1/);
  assert.match(claimsApi, /photo_2/);
  assert.match(claimsApi, /20261227201000_run_claim_photo\.sql/);
  assert.match(claimsApi, /claimPhotoDay/);
  assert.match(claimsApi, /Hôm nay đã gửi làm thêm/);
  assert.match(claimsApi, /Hôm nay đã nhận làm thêm/);
  assert.match(claimsApi, /Ngày này đã có làm thêm đã nhận/);
  assert.match(claimsApi, /status", "nhan"|status === "nhan"|eq\("status", "nhan"\)/);
  assert.match(claimsApi, /Ảnh minh chứng không hợp lệ/);
  assert.match(claimsApi, /claimPhotoOk/);
  assert.match(claimsApi, /gate\.user\.id/);
  assert.match(claimsApi, /Ngày này đã gửi làm thêm/);
  assert.equal(claimsApi.includes('kind === "lam_them" && workDate === today'), false);
  const monthApi = read("app/api/attendance/month/route.ts");
  assert.match(monthApi, /photo_1/);
  assert.match(monthApi, /duplicate key|unique/);
  const claimPhoto = read("app/api/attendance/claim-photo/route.ts");
  assert.match(claimPhoto, /requireUser/);
  assert.equal(claimPhoto.includes("requireAnyDuty"), false);
  assert.match(claimPhoto, /cham-cong/);
  assert.match(claimPhoto, /image\/svg\+xml/);
  assert.match(claimPhoto, /image\\\/jpg/);
  assert.match(claimPhoto, /\/api\/files\?key=/);
  assert.equal(claimPhoto.includes("image/heic"), false);
  assert.match(read("lib/storage/files.ts"), /folder === "cham-cong"/);
  assert.match(mine, /image\/jpg/);
  assert.match(mine, /claimPhotoHref/);
  const photosApi = read("app/api/photos/route.ts");
  assert.match(photosApi, /cham-cong/);
  const filesApi = read("app/api/files/route.ts");
  assert.match(filesApi, /cham-cong/);
  assert.match(filesApi, /canReviewAttendance/);
  const monthUiClaim = read("components/manage/MonthClock.tsx");
  assert.match(monthUiClaim, /claimPhotoHref/);
  const peopleUiClaim = read("components/manage/PeopleBoard.tsx");
  assert.match(peopleUiClaim, /claimPhotoHref/);
});

test("hướng dẫn bỏ tăng ca, thêm xin làm thêm và cài đặt lương", () => {
  const guide = read("components/guide/UserGuide.tsx");
  assert.equal(guide.includes("Tăng ca vào"), false);
  assert.match(guide, /Đăng ký làm thêm/);
  assert.match(guide, /Đăng ký làm thêm hôm nay/);
  assert.match(guide, /Ảnh minh chứng/);
  assert.match(guide, /Yêu cầu sửa đổi/);
  assert.match(guide, /Cài đặt lương/);
  assert.match(guide, /Superadmin/);
  assert.equal(guide.includes("giám đốc"), false);
});

test("logic còn thiếu: cài đặt ca, khối thứ 7, cuối tháng, Excel nghỉ bù", () => {
  const mineApi = read("app/api/attendance/mine/route.ts");
  assert.match(mineApi, /loadPaySetup|setupFromRow|pay_setup/);
  const monthApi = read("app/api/attendance/month/route.ts");
  assert.match(monthApi, /standardDays/);
  const payroll = read("app/api/payroll/route.ts");
  assert.match(payroll, /khoi:/);
  assert.match(payroll, /termsForPeriod|pay_term_history/);
  const claims = read("app/api/attendance/claims/route.ts");
  assert.equal(claims.includes("${period}-31"), false);
  assert.match(claims, /monthEnd/);
  const xlsx = read("app/api/attendance/month/xlsx/route.ts");
  assert.match(xlsx, /comp_rest/);
  assert.match(xlsx, /pay_holidays/);
  assert.match(xlsx, /standardDays/);
});

test("API người dùng chỉ nhân sự, hồ sơ đổi người thì form mới, yêu cầu không lộ khi chưa gắn hồ sơ", () => {
  const users = read("app/api/admin/users/route.ts");
  const usersId = read("app/api/admin/users/[id]/route.ts");
  assert.match(users, /requireHrDesk|nhan_su/);
  assert.equal(users.includes("requirePeopleDesk"), false);
  assert.match(users, /ky_su/);
  assert.equal(users.includes('kind: "nhan_cong"'), false);
  assert.match(usersId, /requireHrDesk|nhan_su/);
  const claims = read("app/api/attendance/claims/route.ts");
  assert.match(claims, /worker\.id/);
  assert.match(claims, /Chưa gắn hồ sơ/);
  assert.match(claims, /if \(\(!review \|\| mineOnly\) && !worker\)/);
  assert.match(claims, /confirm_edit/);
  const applyAt = claims.indexOf("sua_ngay");
  const statusAt = claims.indexOf(".update({");
  assert.ok(applyAt > 0 && statusAt > applyAt);
  const people = read("components/manage/PeopleBoard.tsx");
  assert.match(people, /key=\{person\.id\}/);
  assert.match(people, /field1|Lưu động mức/);
  const month = read("app/api/attendance/month/route.ts");
  assert.match(month, /monthEnd/);
  assert.equal(month.includes("${period}-32"), false);
  const payroll = read("app/api/payroll/route.ts");
  assert.match(payroll, /splitPayDays/);
  assert.match(payroll, /blendPayTerms|mergePayTerms/);
  assert.match(payroll, /probationEndOn|probationDays/);
  assert.match(payroll, /person\.p1|p1_base/);
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /sendClaim[\s\S]*picked/);
});

test("màn gọn: nghỉ bù chọn người, OT từng người, xác nhận thử việc, giờ vào chuẩn", () => {
  const month = read("components/manage/MonthClock.tsx");
  assert.match(month, /aria-label="Người nghỉ bù"/);
  assert.equal(month.includes("staffSummary || []).map((row) => ("), false);
  const people = read("components/manage/PeopleBoard.tsx");
  assert.match(people, /ot_policy|otPolicy/);
  assert.match(people, /Chuyển chính thức/);
  assert.match(people, /effective_on|Ngày hiệu lực/);
  const setup = read("components/manage/PaySetupBoard.tsx");
  assert.match(setup, /Giờ vào chuẩn/);
  const mine = read("components/manage/MineClock.tsx");
  assert.equal((mine.match(/<ClaimList/g) || []).length, 1);
  const system = read("components/admin/SystemBoard.tsx");
  assert.equal(system.includes("Tăng ca"), false);
  assert.match(system, /Làm thêm/);
});

test("lương, quỹ, chốt tháng và điện thoại không còn lỗi đã rà", () => {
  const payroll = read("app/api/payroll/route.ts");
  assert.match(payroll, /paidLeaveOf/);
  assert.match(payroll, /extraDayUnits/);
  assert.match(payroll, /pay_term_history[\s\S]*lte\(/);
  assert.match(payroll, /Chốt chấm công trước khi ghi lương/);
  assert.match(payroll, /Chốt chấm công trước khi khóa lương|Tính lương trước khi chốt/);
  assert.match(payroll, /Kỳ lương đã chốt/);
  assert.equal(payroll.includes("missing: slip3.missing || !monthClosed"), false);
  assert.match(payroll, /missing: slip3.missing/);
  assert.match(payroll, /readPages\(\(start, end\) => gate\.supabase\.from\("workers"\)/);
  assert.match(payroll, /readPages\(\(start, end\) => gate\.supabase\.from\("pay_terms"\)/);
  const cash = read("app/api/cash/route.ts");
  assert.match(cash, /cashEntryKind/);
  assert.match(cash, /bookRef/);
  const claims = read("app/api/attendance/claims/route.ts");
  assert.match(claims, /hours > 24|hours < 0/);
  assert.match(claims, /readPages/);
  const month = read("app/api/attendance/month/route.ts");
  assert.match(month, /Chọn tháng/);
  assert.match(month, /readPages\(\(start, end\) => gate\.supabase\.from\("workers"\)/);
  assert.match(month, /chunkIds|slice\(at, at \+ /);
  const xlsx = read("app/api/attendance/month/xlsx/route.ts");
  assert.match(xlsx, /admin_edit/);
  assert.match(xlsx, /readPages/);
  assert.match(xlsx, /staff_punches/);
  const worker = read("app/api/attendance/route.ts");
  assert.match(worker, /memberRole === "admin"/);
  const payments = read("app/api/payments/route.ts");
  assert.match(payments, /\.in\("measurement_id", measurementIds\)/);
  assert.match(payments, /\.in\("scope_change_id", scopeChangeIds\)/);
  const people = read("components/manage/PeopleBoard.tsx");
  assert.match(people, /Phép/);
  assert.match(people, /Lưu tháng/);
  assert.match(people, /pay-\$\{person\.id\}|prefix\}-leave-\$\{person\.id\}/);
  const monthUi = read("components/manage/MonthClock.tsx");
  assert.match(monthUi, /data-label="Công"/);
  assert.match(monthUi, /photo_1/);
  assert.match(monthUi, /claimPhotoHref/);
  const site = read("components/report/SiteDay.tsx");
  assert.match(site, /4rem\+env\(safe-area-inset-bottom\)/);
  const catalog = read("components/manage/CatalogDesk.tsx");
  assert.match(catalog, /4rem\+env\(safe-area-inset-bottom\)/);
  const css = read("app/globals.css");
  assert.match(css, /flex: 1 1 calc\(33/);
  const users = read("components/admin/UserAdmin.tsx");
  assert.match(users, /size-5|min-h-11/);
});

test("màn hay mở lại đọc qua cache, chấm công của tôi tải song song", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /getJson\("\/api\/attendance\/mine"/);
  assert.match(mine, /Promise\.all/);
  assert.equal(mine.includes('fetch("/api/attendance/mine", { credentials: "include" })'), false);
  const monthUi = read("components/manage/MonthClock.tsx");
  assert.match(monthUi, /getJson\(`/);
  assert.equal(monthUi.includes("fetch(`/api/attendance/month"), false);
  const setup = read("components/manage/PaySetupBoard.tsx");
  assert.match(setup, /getJson\("\/api\/pay-setup"/);
  assert.equal(/kind: "holiday"[\s\S]{0,280}\.then\(\(\) =>/.test(setup), false);
  assert.match(setup, /kind: "holiday"[\s\S]{0,400}response\.ok/);
  const clockDesk = read("components/manage/ClockDesk.tsx");
  assert.match(clockDesk, /getJson\("\/api\/auth\/session"/);
  assert.equal(clockDesk.includes('fetch("/api/auth/session"'), false);
  const catalog = read("components/manage/CatalogDesk.tsx");
  assert.match(catalog, /getJson\("\/api\/registers\/catalog"/);
  const time = read("components/manage/TimeBoard.tsx");
  assert.match(time, /getJson\(`\/api\/attendance/);
});

test("truy vấn chấm công, cổng và sổ nhà cung cấp không xếp hàng, không kéo giấy máy cả công ty", () => {
  const mineApi = read("app/api/attendance/mine/route.ts");
  assert.match(mineApi, /Promise\.all/);
  const monthApi = read("app/api/attendance/month/route.ts");
  assert.match(monthApi, /Promise\.all\(\[[\s\S]*staff_punch_gps/);
  const papers = read("app/api/papers/route.ts");
  assert.match(papers, /machine_papers[\s\S]*\.in\("equipment_id"/);
  const catalog = read("app/api/registers/catalog/route.ts");
  assert.match(catalog, /readPages/);
  const setupApi = read("app/api/pay-setup/route.ts");
  assert.match(setupApi, /Promise\.all/);
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /\/api\/payroll\?period=/);
  const pay = read("lib/data/pay.ts");
  assert.match(pay, /setupMemo/);
});

test("cài đặt lương và tổng kết tháng thu gọn thành danh sách, mở rộng khi bấm", () => {
  const setup = read("components/manage/PaySetupBoard.tsx");
  assert.match(setup, /role="dialog"/);
  assert.match(setup, /Giờ vào chuẩn/);
  const month = read("components/manage/MonthClock.tsx");
  assert.match(month, /khoiLabel|Khối quản trị/);
  assert.match(month, /role="dialog"/);
});

test("màn chấm điện thoại nút to, ít chữ, lần chấm gọn", () => {
  const mine = read("components/manage/MineClock.tsx");
  assert.match(mine, /min-h-24/);
  assert.match(mine, /text-3xl/);
  assert.match(mine, /Cho phép vị trí/);
  assert.equal(mine.includes("Máy hỏi thì bấm Cho phép."), false);
});

test("tổng kết tháng và ngày nghỉ chia danh sách với thông tin", () => {
  const month = read("components/manage/MonthClock.tsx");
  assert.match(month, /clock-split/);
  assert.match(month, /Danh sách/);
  assert.match(month, /Thông tin/);
  assert.match(month, /Quay lại danh sách/);
  const leave = read("components/manage/LeaveBoard.tsx");
  assert.match(leave, /clock-tabs/);
  assert.match(leave, /Lịch nghỉ/);
  const people = read("components/manage/PeopleBoard.tsx");
  assert.match(people, /clock-split|DeskTabs|clock-tabs/);
  const css = read("app/globals.css");
  assert.match(css, /\.clock-split/);
});

test("cửa sổ một người hiện từng ngày, giờ từng lần chấm và định vị", () => {
  const month = read("components/manage/MonthClock.tsx");
  assert.match(month, /staffDaysOf\(/);
  assert.match(month, /<StaffSummaryTable rows=\{pack\?\.staffSummary \|\| \[\]\} days=\{staffRows\} seeGps=/);
  const dialog = month.slice(month.indexOf("function StaffSummaryTable"), month.indexOf("function ClaimTable"));
  assert.match(dialog, /Từng ngày/);
  assert.match(dialog, /punch\.at/);
  assert.match(dialog, /gpsNote\(punch\)/);
  assert.match(dialog, /max-h-\[/);
});

test("nhãn ô và đề mục dùng màu cam đậm", () => {
  const css = read("app/globals.css");
  assert.match(css, /\.field-label/);
  assert.match(css, /\.section-title/);
  assert.match(css, /#c2410c|#C2410C|#9a3412|#9A3412/);
});

test("hướng dẫn nói bảng tiến độ và xuất PDF", () => {
  const guide = read("components/guide/UserGuide.tsx");
  assert.match(guide, /Xuất PDF/);
  assert.match(guide, /mũi tên/);
});

test("menu thi công có mục Tiến độ để mở bảng", () => {
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /label: "Thi công"[\s\S]*href: "\/manage", label: "Sổ công trình"[\s\S]*href: "\/schedule", label: "Tiến độ", icon:/);
  const guide = read("components/guide/UserGuide.tsx");
  assert.match(guide, /Sổ công trình, Tiến độ, Chấm công/);
});

test("thêm hạng mục nhận cha và đánh dấu nhóm", () => {
  const catalog = read("app/api/projects/[id]/catalog/route.ts");
  assert.match(catalog, /parent_id/);
  assert.match(catalog, /is_group/);
  assert.match(catalog, /is_group: false/);
  assert.match(catalog, /childrenToAttach/);
});

test("màn tiến độ hiện bảng Gantt và xuất PDF", () => {
  const board = read("components/manage/ScheduleBoard.tsx");
  assert.match(board, /TIẾN ĐỘ THI CÔNG/);
  assert.match(board, /Xuất PDF/);
  assert.match(board, /Số ngày/);
  assert.match(board, /Chưa đủ ngày/);
  assert.match(board, /schedule\/pdf/);
  assert.match(board, /loadToken/);
  assert.match(board, /shownProject/);
  assert.match(board, /loadTasks\(project, token\)/);
  assert.match(board, /setNotice\(""\)/);
  assert.match(board, /disabled=\{!canPlan \|\| busy\}|disabled=\{busy\}/);
  assert.match(board, /tasksReady/);
  assert.match(board, /finally/);
  assert.match(board, /max-w-\[/);
  assert.match(board, /100cqw|sticky bottom/);
  assert.equal(board.includes("min-w-max"), false);
  assert.equal(board.includes("<select"), false);
  const shell = read("components/layout/AppShell.tsx");
  assert.match(shell, /wide/);
  assert.match(shell, /\/schedule/);
  assert.equal(shell.includes("wide: _wide = false"), false);
});

test("hiện trường không ghi ngày kế hoạch, trễ phải có lý do", () => {
  const route = read("app/api/projects/[id]/schedule/route.ts");
  assert.match(route, /fieldOnly/);
  assert.match(route, /assertScheduleSave/);
  assert.match(route, /actual_start: dates.actual_start/);
});

test("API tiến độ trả lịch ngày và mũi tên", () => {
  const route = read("app/api/projects/[id]/schedule/route.ts");
  assert.match(route, /orderGanttTasks/);
  assert.match(route, /ganttCalendar/);
  assert.match(route, /ganttArrow/);
  assert.match(route, /inclusiveDays/);
});

test("xác nhận hiện popup giữa màn hình, không dùng hộp trình duyệt", () => {
  const files = walk(join(root, "components")).concat(walk(join(root, "app")));
  for (const path of files) {
    const text = readFileSync(path, "utf8");
    assert.equal(text.includes("window.confirm"), false, path);
  }
  const host = read("components/ui/ConfirmHost.tsx");
  assert.match(host, /items-center justify-center/);
  assert.match(host, /role="dialog"/);
  assert.match(host, /Đồng ý/);
  assert.match(host, /Hủy/);
  const layout = read("app/layout.tsx");
  assert.match(layout, /ConfirmHost/);
});
