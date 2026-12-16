export type PayTerms = {
  payKind: "thang" | "ngay";
  basePay: number;
  standardDays: number;
  otWeekday: number;
  otWeekend: number;
};

export type WorkDay = { date: string; status: string; overtimeMinutes: number };

export type PaySlip = {
  dayUnits: number;
  absentUnits: number;
  base: number;
  overtime: number;
  bonus: number;
  deduction: number;
  net: number;
  missing: boolean;
};

export function isWeekend(date: string) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

export function hourlyPay(terms: PayTerms) {
  const days = terms.standardDays > 0 ? terms.standardDays : 26;
  if (terms.payKind === "ngay") return terms.basePay / 8;
  return terms.basePay / days / 8;
}

export function payrollFor(terms: PayTerms, days: WorkDay[], bonus = 0, deduction = 0): PaySlip {
  let present = 0;
  let absent = 0;
  for (const day of days) {
    if (day.status === "Có mặt") present += 1;
    else if (day.status === "Nửa ngày") {
      present += 0.5;
      absent += 0.5;
    } else if (day.status === "Vắng") absent += 1;
  }
  const prize = Math.round(bonus);
  const cut = Math.round(deduction);
  if (days.length === 0) {
    return { dayUnits: 0, absentUnits: 0, base: 0, overtime: 0, bonus: prize, deduction: cut, net: Math.max(0, prize - cut), missing: true };
  }
  const daily = terms.standardDays > 0 ? terms.basePay / terms.standardDays : 0;
  const base = terms.payKind === "ngay"
    ? Math.round(terms.basePay * present)
    : Math.max(0, Math.round(terms.basePay - daily * absent));
  const hour = hourlyPay(terms);
  const overtime = Math.round(days.reduce((sum, day) => {
    if (day.overtimeMinutes <= 0) return sum;
    const rate = isWeekend(day.date) ? terms.otWeekend : terms.otWeekday;
    return sum + hour * (day.overtimeMinutes / 60) * rate;
  }, 0));
  return {
    dayUnits: present,
    absentUnits: absent,
    base,
    overtime,
    bonus: prize,
    deduction: cut,
    net: Math.max(0, base + overtime + prize - cut),
    missing: false,
  };
}

export function payrollJournal(rows: { name: string; net: number }[]) {
  return rows.filter((row) => row.net > 0).flatMap((row) => [
    { account: "642", partner: "", project: "", debit: row.net, credit: 0 },
    { account: "334", partner: row.name, project: "", debit: 0, credit: row.net },
  ]);
}

export function payrollDate(period: string, today: string) {
  const [year, month] = period.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${period}-${String(last).padStart(2, "0")}`;
  return today.slice(0, 7) === period && today < end ? today : end;
}
