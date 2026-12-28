import { isKhoi } from "./khoi.ts";

type GuideSetup = { standardDays: number; mealCap: number; bhxhFloor: number };
type Contract = "OFFICIAL" | "PROBATION" | "SEASONAL";

export type PayFieldId = "p1" | "meal" | "field_daily" | "phone_pay" | "responsibility" | "p3" | "probation_salary" | "daily_rate" | "dependents";

const vnd = (value: number) => new Intl.NumberFormat("vi-VN").format(Math.round(value || 0));

export const PAY_FIELDS: { id: PayFieldId; label: string; unit: string; contracts: Contract[]; hint: (setup: GuideSetup) => string }[] = [
  {
    id: "p1",
    label: "P1 · Lương cơ bản",
    unit: "đ/tháng",
    contracts: ["OFFICIAL"],
    hint: (setup) => `Lương ghi trên hợp đồng. Trả theo (ngày công + ngày phép) / ${setup.standardDays} công chuẩn. BHXH đóng theo số này, thấp nhất ${vnd(setup.bhxhFloor)} đ.`,
  },
  {
    id: "meal",
    label: "Ăn ca",
    unit: "đ/tháng",
    contracts: ["OFFICIAL"],
    hint: (setup) => `Trả theo ngày công thực làm. Tối đa ${vnd(setup.mealCap)} đ/tháng. Không tính thuế.`,
  },
  {
    id: "field_daily",
    label: "Lưu động",
    unit: "đ/ngày",
    contracts: ["OFFICIAL"],
    hint: () => "Cho người đi công trường. Nhân số ngày Hiện trường của tháng. Ở camp hoặc khối quản trị thì không tính. Không tính thuế.",
  },
  {
    id: "phone_pay",
    label: "Điện thoại",
    unit: "đ/tháng",
    contracts: ["OFFICIAL"],
    hint: () => "Phụ cấp điện thoại. Trả theo ngày công thực làm. Không tính thuế.",
  },
  {
    id: "responsibility",
    label: "Trách nhiệm",
    unit: "đ/tháng",
    contracts: ["OFFICIAL"],
    hint: () => "Phụ cấp chức vụ, tổ trưởng. Trả theo ngày công thực làm. Không tính thuế.",
  },
  {
    id: "p3",
    label: "P3 · Thưởng hiệu quả",
    unit: "đ/tháng",
    contracts: ["OFFICIAL"],
    hint: () => "Mức P3 khi đạt đủ việc. Trả theo ngày công rồi nhân hệ số K nhập hàng tháng. Có tính thuế.",
  },
  {
    id: "probation_salary",
    label: "Lương thử việc",
    unit: "đ/tháng",
    contracts: ["PROBATION"],
    hint: (setup) => `Chỉ dùng khi hợp đồng thử việc. Trả theo (ngày công + ngày phép) / ${setup.standardDays} công chuẩn. Không đóng BHXH.`,
  },
  {
    id: "daily_rate",
    label: "Đơn giá thời vụ",
    unit: "đ/ngày",
    contracts: ["SEASONAL"],
    hint: () => "Chỉ dùng khi hợp đồng thời vụ. Nhân số ngày công thực làm. Không đóng BHXH.",
  },
  {
    id: "dependents",
    label: "Người phụ thuộc",
    unit: "người",
    contracts: ["OFFICIAL"],
    hint: () => "Số người phụ thuộc đã đăng ký giảm trừ thuế thu nhập. Chỉ áp dụng hợp đồng chính thức.",
  },
];

export const PAY_CHECKS = {
  camp: "Ở camp: công ty lo chỗ ở, không nhận Lưu động.",
  bhxh: "Đóng BHXH: tick cho mọi người hợp đồng chính thức, luật bắt buộc.",
  ck08: "Có Cam kết 08 (mẫu 08/CK-TNCN): thử việc, thời vụ đã nộp giấy thì không bị trừ 10% thuế.",
};

export const OT_POLICY_GUIDE: { id: "" | "STATUTORY" | "NORMAL" | "CUSTOM"; label: string; hint: string }[] = [
  { id: "", label: "Theo cài đặt", hint: "Dùng mức chung ở Cài đặt lương. Chọn khi không có thỏa thuận riêng." },
  { id: "STATUTORY", label: "Theo luật", hint: "Ngày thường 150%, Chủ nhật 200%, lễ 300%, giờ đêm thêm 30%." },
  { id: "NORMAL", label: "Mức thường", hint: "Giờ làm thêm trả bằng giờ thường, không nhân hệ số." },
  { id: "CUSTOM", label: "Mức riêng", hint: "Dùng hệ số riêng đã nhập ở Cài đặt lương." },
];

export const OT_BASE_GUIDE: { id: "" | "P1_ONLY" | "P1_PLUS_P3" | "FULL_GROSS" | "CUSTOM_FIXED"; label: string; hint: string }[] = [
  { id: "", label: "Theo cài đặt", hint: "Dùng nền chung ở Cài đặt lương." },
  { id: "P1_ONLY", label: "P1", hint: "Đơn giá giờ = P1 / công chuẩn / số giờ một ngày." },
  { id: "P1_PLUS_P3", label: "P1+P3", hint: "Đơn giá giờ tính từ P1 cộng P3." },
  { id: "FULL_GROSS", label: "Gross", hint: "Đơn giá giờ tính từ toàn bộ thu nhập mục tiêu." },
  { id: "CUSTOM_FIXED", label: "Khoán", hint: "Dùng đơn giá giờ và ngày cố định ở Cài đặt lương." },
];

export function payFieldUsed(id: PayFieldId, contract: string) {
  return PAY_FIELDS.some((item) => item.id === id && (item.contracts as string[]).includes(contract));
}

export function payChecklist(person: {
  khoi?: string;
  contractType?: string;
  p1?: number;
  probationSalary?: number;
  probationEnd?: string;
  dailyRate?: number;
  fieldDaily?: number;
  camp?: boolean;
}) {
  const out: string[] = [];
  if (!isKhoi(person.khoi)) out.push("Chọn khối ở tab Việc.");
  if (person.contractType === "OFFICIAL") {
    if (!(Number(person.p1) > 0)) out.push("Điền P1 · Lương cơ bản.");
    else if (person.khoi === "ky_thuat" && !person.camp && !(Number(person.fieldDaily) > 0)) out.push("Khối kỹ thuật không ở camp: chọn mức Lưu động.");
  } else if (person.contractType === "PROBATION") {
    if (!(Number(person.probationSalary) > 0)) out.push("Điền Lương thử việc.");
    if (!person.probationEnd) out.push("Điền ngày Hết thử việc ở tab Hợp đồng.");
  } else if (person.contractType === "SEASONAL") {
    if (!(Number(person.dailyRate) > 0)) out.push("Điền Đơn giá thời vụ.");
  } else {
    out.push("Chọn loại hợp đồng ở tab Hợp đồng.");
  }
  return out;
}

type ExplainSetup = GuideSetup & {
  hoursPerDay: number;
  bhxhWorker: number;
  bhxhCompany: number;
  selfDeduct: number;
  dependentDeduct: number;
  field1: number;
  field2: number;
  field3: number;
  fieldOnExtra: boolean;
};

export type PayExplain = { title: string; rows: [string, string][] };

const pct = (rate: number) => `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(rate * 100)}%`;

export function payExplain(setup: ExplainSetup) {
  const days = setup.standardDays > 0 ? setup.standardDays : 26;
  const hours = setup.hoursPerDay > 0 ? setup.hoursPerDay : 8;
  const half = Math.round(days / 2);
  const hourP1 = 8_000_000 / days / hours;
  const bhxhBase = Math.max(8_000_000, setup.bhxhFloor);
  return {
    p1: {
      title: "P1 · Lương cơ bản",
      rows: [
        ["Là gì", "Mức lương chính ghi trên hợp đồng lao động, chưa gồm phụ cấp và thưởng."],
        ["Vì sao", "Là gốc để tính lương theo ngày công, tiền đóng BHXH và đơn giá làm thêm khi chọn nền P1."],
        ["Điền thế nào", `Điền đúng số trên hợp đồng. Tháng có (ngày công + ngày phép) đủ ${days} thì nhận đủ P1, thiếu thì nhận theo tỷ lệ.`],
        ["Ví dụ", `P1 8.000.000, đi ${days - 2} công + 1 ngày phép: nhận 8.000.000 × ${days - 1}/${days} = ${vnd((8_000_000 * (days - 1)) / days)} đ.`],
      ],
    },
    meal: {
      title: "Ăn ca",
      rows: [
        ["Là gì", "Tiền ăn giữa ca công ty trả hằng tháng."],
        ["Vì sao", "Khoản này không tính thuế thu nhập, nên tách riêng khỏi P1 để người lao động không bị tính thuế phần này."],
        ["Điền thế nào", `Điền mức ăn ca của người này. Hệ thống trả tối đa ${vnd(setup.mealCap)} đ/tháng và chia theo ngày công thực làm. Ngày phép không có ăn ca.`],
        ["Ví dụ", `Ăn ca 780.000, đi ${half}/${days} công: nhận ${vnd((Math.min(780_000, setup.mealCap) * half) / days)} đ.`],
      ],
    },
    field: {
      title: "Lưu động · phụ cấp đi công trường",
      rows: [
        ["Là gì", "Tiền công ty trả thêm cho mỗi ngày người lao động làm ở công trường xa, bù chi phí đi lại và ăn ở."],
        ["Vì sao", "Người đi công trường tốn kém hơn người làm văn phòng. Khoản này không tính thuế thu nhập."],
        ["Mức", `Cài đặt lương có sẵn ba mức: ${vnd(setup.field1)}, ${vnd(setup.field2)}, ${vnd(setup.field3)} đ/ngày. Bấm một mức để điền nhanh, hoặc gõ số khác. Ai nhận mức nào theo quy chế lương công ty. Muốn đổi ba mức thì sửa ở Cài đặt lương.`],
        ["Khi nào điền", "Chỉ điền cho người đi công trường. Người làm văn phòng để 0. Người ở camp hoặc khối quản trị không được tính dù có điền."],
        ["Tính ngày", `Số ngày lấy từ ô Ngày hiện trường ở bảng lương tháng${setup.fieldOnExtra ? ", cộng cả ngày làm thêm" : ""}. Khối kỹ thuật không ở camp tự lấy theo ngày công.`],
        ["Ví dụ", `Mức ${vnd(setup.field2)} × 22 ngày hiện trường = ${vnd(setup.field2 * 22)} đ.`],
      ],
    },
    p3: {
      title: "P3 · Thưởng hiệu quả",
      rows: [
        ["Là gì", "Thưởng hằng tháng theo mức hoàn thành công việc."],
        ["Vì sao", "Tách riêng để thưởng nhiều hay ít theo kết quả mà không phải sửa lương hợp đồng."],
        ["Điền thế nào", "Điền mức P3 khi đạt 100%. Hằng tháng nhập hệ số K ở bảng lương tháng: K = 1 là đạt đủ, 0,8 là đạt 80%, 0 là không có P3. P3 có tính thuế, không đóng BHXH."],
        ["Ví dụ", "P3 2.000.000, đi đủ công, K = 0,8: nhận 1.600.000 đ."],
      ],
    },
    dependents: {
      title: "Người phụ thuộc",
      rows: [
        ["Là gì", "Con, cha mẹ hoặc người khác mà người lao động đang nuôi và đã đăng ký người phụ thuộc với cơ quan thuế."],
        ["Vì sao", `Mỗi người phụ thuộc được trừ ${vnd(setup.dependentDeduct)} đ/tháng trước khi tính thuế, nên thuế thấp hơn. Bản thân người lao động luôn được trừ ${vnd(setup.selfDeduct)} đ.`],
        ["Khi nào điền", "Chỉ điền số người đã có đăng ký với cơ quan thuế. Chưa đăng ký thì để 0. Chỉ áp dụng hợp đồng chính thức."],
        ["Ví dụ", `2 người phụ thuộc: phần thu nhập tính thuế giảm thêm ${vnd(setup.dependentDeduct * 2)} đ mỗi tháng.`],
      ],
    },
    camp: {
      title: "Ở camp",
      rows: [
        ["Là gì", "Người ở lán trại công ty dựng tại công trường, công ty lo chỗ ở."],
        ["Vì sao", "Đã được lo chỗ ở nên không nhận phụ cấp Lưu động."],
        ["Khi nào tick", "Tick khi người đó ở camp. Bỏ tick khi tự đi lại hoặc tự thuê chỗ ở."],
        ["Ví dụ", `Đã điền Lưu động ${vnd(setup.field2)}/ngày nhưng tick Ở camp: Lưu động tháng đó bằng 0.`],
      ],
    },
    bhxh: {
      title: "BHXH · Bảo hiểm bắt buộc",
      rows: [
        ["Là gì", `Gồm bảo hiểm xã hội, y tế và thất nghiệp. Người lao động đóng ${pct(setup.bhxhWorker)}, trừ vào lương. Công ty đóng thêm ${pct(setup.bhxhCompany)}, không trừ vào lương. Tính trên P1, thấp nhất ${vnd(setup.bhxhFloor)} đ.`],
        ["Vì sao", "Luật bắt buộc đóng cho người có hợp đồng lao động từ đủ 1 tháng. Có đóng thì người lao động được hưởng chế độ ốm đau, thai sản, thất nghiệp, lương hưu và có thẻ bảo hiểm y tế."],
        ["Khi nào tick", "Tick cho mọi người hợp đồng chính thức. Chỉ bỏ tick khi kế toán xác nhận người đó không thuộc diện đóng, ví dụ đã nghỉ hưu và đang hưởng lương hưu. Hệ thống chỉ trừ BHXH cho hợp đồng chính thức, thử việc và thời vụ không bị trừ dù có tick. Theo luật, hợp đồng thời vụ từ đủ 1 tháng cũng phải đóng, gặp trường hợp này báo kế toán xử lý."],
        ["Không tick thì sao", "Hệ thống không trừ BHXH của người này. Nếu người đó thuộc diện phải đóng thì công ty đang làm sai luật."],
        ["Ví dụ", `P1 8.000.000: trừ lương ${vnd(setup.bhxhWorker * bhxhBase)} đ. Công ty đóng thêm ${vnd(setup.bhxhCompany * bhxhBase)} đ.`],
      ],
    },
    ck08: {
      title: "Cam kết 08 · Mẫu 08/CK-TNCN",
      rows: [
        ["Là gì", "Bản cam kết thu nhập theo mẫu 08/CK-TNCN của cơ quan thuế. Người lao động tự điền, ký rồi nộp cho kế toán."],
        ["Vì sao", "Với hợp đồng thử việc và thời vụ, công ty phải tạm trừ 10% thuế khi thu nhập từ 2.000.000 đ trở lên. Người chỉ có thu nhập ở công ty mình và cả năm ước chưa tới mức phải nộp thuế được làm cam kết này để không bị trừ 10%."],
        ["Khi nào tick", "Chỉ tick khi kế toán đã nhận bản cam kết có chữ ký. Người làm cam kết cần có mã số thuế. Không có giấy thì không tick. Hợp đồng chính thức không dùng ô này."],
        ["Ví dụ", "Thời vụ 20 ngày × 400.000 = 8.000.000. Không tick: trừ thuế 800.000 đ. Có tick: không trừ."],
      ],
    },
    ot_policy: {
      title: "Hệ số làm thêm",
      rows: [
        ["Là gì", "Cho biết một giờ làm thêm được trả gấp bao nhiêu lần giờ thường."],
        ["Vì sao", "Luật lao động quy định trả làm thêm tối thiểu 150% ngày thường, 200% ngày nghỉ tuần, 300% ngày lễ."],
        ["Chọn thế nào", "Không có thỏa thuận riêng thì để Theo cài đặt. Theo luật: dùng đúng mức luật. Mức thường: trả bằng giờ thường, chỉ chọn khi kế toán xác nhận có thỏa thuận riêng. Mức riêng: dùng hệ số nhập ở Cài đặt lương."],
        ["Ví dụ", `Đơn giá giờ ${vnd(hourP1)} đ, làm thêm 4 giờ ngày thường theo luật: ${vnd(hourP1)} × 4 × 150% = ${vnd(hourP1 * 4 * 1.5)} đ.`],
      ],
    },
    ot_base: {
      title: "Nền đơn giá giờ",
      rows: [
        ["Là gì", `Số tiền dùng để tính ra giá 1 giờ công khi trả làm thêm. Đơn giá giờ = nền ÷ ${days} công chuẩn ÷ ${hours} giờ.`],
        ["Vì sao", "Nền càng lớn thì tiền làm thêm càng cao. Công ty chọn nền theo quy chế lương."],
        ["Các lựa chọn", "P1: chỉ lương cơ bản, hay dùng nhất. P1+P3: lương cơ bản cộng thưởng hiệu quả. Gross: P1 + ăn ca + lưu động × công chuẩn + điện thoại + trách nhiệm + P3. Khoán: đơn giá giờ và ngày cố định nhập ở Cài đặt lương. Theo cài đặt: dùng nền chung của công ty."],
        ["Thử việc, thời vụ", `Thử việc lấy lương thử việc làm nền. Thời vụ lấy đơn giá ngày ÷ ${hours} giờ. Lựa chọn ở đây không ảnh hưởng hai loại này.`],
        ["Ví dụ", `P1 8.000.000, P3 2.000.000. Nền P1: ${vnd(hourP1)} đ/giờ. Nền P1+P3: ${vnd(10_000_000 / days / hours)} đ/giờ.`],
      ],
    },
  } satisfies Record<string, { title: string; rows: [string, string][] }>;
}

export function payMonthHints(setup: GuideSetup) {
  return {
    leave: "Ngày nghỉ vẫn trả lương: lễ không làm, đơn phép năm và hiếu hỷ đã nhận. Hệ thống tự điền. Đã bấm Lưu tháng thì giữ số đã lưu, đơn duyệt sau phải cộng tay.",
    field: "Số ngày đi công trường để tính Lưu động. Khối kỹ thuật không ở camp tự lấy theo ngày công. Đã lưu thì giữ số đã lưu.",
    k: `Hệ số nhân P3. 1 là đạt đủ, 0,8 là đạt 80%. Công chuẩn ${setup.standardDays}.`,
    advance: "Tiền đã ứng trong tháng. Trừ vào thực lĩnh, không giảm thuế.",
    bonus: "Thưởng thêm trong tháng. Cộng vào Gross và có tính thuế.",
    deduct: "Khoản trừ khác: phạt, bồi thường, trừ đồ. Trừ vào thực lĩnh.",
  };
}
