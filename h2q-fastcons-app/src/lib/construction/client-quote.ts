export type QuoteKind = "group" | "area" | "item";

export type QuoteLine = {
  id: string;
  kind: QuoteKind;
  stt: string;
  description: string;
  spec: string;
  unit: string;
  qty: number;
  materialRate: number;
  laborRate: number;
};

export type QuoteCover = {
  number: string;
  date: string;
  client: string;
  job: string;
  address: string;
  payment: string;
  validity: string;
  schedule: string;
  note: string;
  submittedBy: string;
  approvedBy: string;
  issuer: string;
  issuerAddress: string;
  issuerContact: string;
};

export type QuoteIndirect = {
  design: number;
  transport: number;
  customs: number;
  insuranceIncluded: boolean;
  insurance: number;
  contingency: number;
  profit: number;
  vatPercent: number;
};

export type QuoteBucket = {
  name: string;
  stt: string;
  amount: number;
  firstRow: number;
  lastRow: number;
};

export function lineMoney(line: Pick<QuoteLine, "qty" | "materialRate" | "laborRate">) {
  const qty = Number(line.qty) || 0;
  const material = Math.round(qty * (Number(line.materialRate) || 0));
  const labor = Math.round(qty * (Number(line.laborRate) || 0));
  return { material, labor, total: material + labor };
}

export function quoteBuckets(lines: QuoteLine[]): QuoteBucket[] {
  const buckets: QuoteBucket[] = [];
  let current: QuoteBucket | null = null;
  lines.forEach((line, index) => {
    const row = index + 6;
    if (line.kind === "group" || line.kind === "area") {
      current = { name: line.description, stt: line.kind === "area" ? line.stt : "", amount: 0, firstRow: 0, lastRow: 0 };
      buckets.push(current);
      return;
    }
    if (!current) {
      current = { name: "Hạng mục", stt: "", amount: 0, firstRow: 0, lastRow: 0 };
      buckets.push(current);
    }
    const money = lineMoney(line).total;
    current.amount += money;
    if (!current.firstRow) current.firstRow = row;
    current.lastRow = row;
  });
  return buckets.filter((bucket) => bucket.firstRow > 0);
}

export function roundThousands(value: number) {
  return Math.round(value / 1000) * 1000;
}

export function quoteRollup(direct: number, indirect: QuoteIndirect) {
  const extras = [indirect.design, indirect.transport, indirect.customs, indirect.insuranceIncluded ? 0 : indirect.insurance, indirect.contingency, indirect.profit]
    .reduce((sum, value) => sum + Math.round(Number(value) || 0), 0);
  const vat = Math.round(direct * (Number(indirect.vatPercent) || 0) / 100);
  return {
    direct,
    extras,
    vat,
    grand: roundThousands(direct + extras + vat),
  };
}

export function blankQuoteLines(): QuoteLine[] {
  return [
    line("group", "I", "Công tác tạm"),
    line("item", "1.1", "", "lot", 1),
    line("group", "II", "Hạng mục xây dựng"),
    line("area", "1", "Hạng mục 1"),
    line("item", "1.1", "", "m2", 0),
  ];
}

export function blankCover(): QuoteCover {
  return {
    number: "",
    date: "",
    client: "",
    job: "",
    address: "",
    payment: "Theo hợp đồng",
    validity: "30 days",
    schedule: "30 days",
    note: "Làm tròn đến hàng nghìn VND",
    submittedBy: "",
    approvedBy: "",
    issuer: "H2Q Design & Construction",
    issuerAddress: "",
    issuerContact: "",
  };
}

export function blankIndirect(): QuoteIndirect {
  return {
    design: 0,
    transport: 0,
    customs: 0,
    insuranceIncluded: true,
    insurance: 0,
    contingency: 0,
    profit: 0,
    vatPercent: 10,
  };
}

export function asQuoteLines(value: unknown): QuoteLine[] {
  if (!Array.isArray(value)) return blankQuoteLines();
  const lines = value.map((row) => {
    const item = row as Partial<QuoteLine>;
    const kind = item.kind === "group" || item.kind === "area" || item.kind === "item" ? item.kind : "item";
    return {
      id: String(item.id || `${kind}-${item.stt || ""}`),
      kind,
      stt: String(item.stt || ""),
      description: String(item.description || ""),
      spec: String(item.spec || ""),
      unit: String(item.unit || ""),
      qty: Number(item.qty) || 0,
      materialRate: Math.round(Number(item.materialRate) || 0),
      laborRate: Math.round(Number(item.laborRate) || 0),
    };
  });
  return lines.length ? lines : blankQuoteLines();
}

export function asCover(value: unknown): QuoteCover {
  const row = (value || {}) as Partial<QuoteCover>;
  return { ...blankCover(), ...row };
}

export function asIndirect(value: unknown): QuoteIndirect {
  const row = (value || {}) as Partial<QuoteIndirect>;
  return {
    ...blankIndirect(),
    ...row,
    design: Math.round(Number(row.design) || 0),
    transport: Math.round(Number(row.transport) || 0),
    customs: Math.round(Number(row.customs) || 0),
    insurance: Math.round(Number(row.insurance) || 0),
    contingency: Math.round(Number(row.contingency) || 0),
    profit: Math.round(Number(row.profit) || 0),
    vatPercent: row.vatPercent == null ? 10 : Number(row.vatPercent) || 0,
    insuranceIncluded: row.insuranceIncluded !== false,
  };
}

function line(kind: QuoteKind, stt: string, description: string, unit = "", qty = 0): QuoteLine {
  return { id: `${kind}-${stt}-${description}`, kind, stt, description, spec: "", unit, qty, materialRate: 0, laborRate: 0 };
}
