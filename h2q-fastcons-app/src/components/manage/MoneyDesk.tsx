"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { CashBoard } from "@/components/manage/CashBoard";
import { PaymentBoard } from "@/components/manage/PaymentBoard";
import { PeopleBoard } from "@/components/manage/PeopleBoard";

const TABS = [
  ["quy", "Sổ quỹ"],
  ["thanh-toan", "Thanh toán"],
  ["luong", "Tính lương tháng"],
] as const;

export function MoneyDesk({ initialBook }: { initialBook: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("tab");
  const tab = asked === "thanh-toan" || asked === "luong" ? asked : "quy";

  function open(next: (typeof TABS)[number][0]) {
    const book = params.get("book");
    const query = new URLSearchParams();
    if (next !== "quy") query.set("tab", next);
    if (book && next === "quy") query.set("book", book);
    const suffix = query.toString();
    router.replace(suffix ? `/cash?${suffix}` : "/cash");
  }

  return (
    <div className="space-y-4">
      <div role="tablist" className="desk-tabs ledger-tabs" aria-label="Tiền">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "is-on" : ""} onClick={() => open(id)}>{label}</button>
        ))}
      </div>
      {tab === "quy" ? <CashBoard initialBook={initialBook} /> : null}
      {tab === "thanh-toan" ? <PaymentBoard /> : null}
      {tab === "luong" ? <PeopleBoard mode="luong" /> : null}
    </div>
  );
}
