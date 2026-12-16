"use client";

import Link from "next/link";

export const LEDGER_TABS: { id: string; label: string }[] = [
  { id: "ngay", label: "Báo cáo ngày" },
  { id: "bao-cao", label: "Báo cáo tổng" },
  { id: "tai-lieu", label: "Thông tin & Tài liệu" },
];

export function ledgerHref(code: string, tab: string) {
  const base = `/manage/${encodeURIComponent(code)}`;
  if (!tab || tab === "ngay") return base;
  return `${base}?tab=${encodeURIComponent(tab)}`;
}

export function ProjectLinks({ code, tab }: { code: string; tab: string }) {
  return (
    <nav className="desk-tabs ledger-tabs sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 mb-4 lg:top-0" aria-label="Sổ công trình">
      {LEDGER_TABS.map((item) => {
        const on = item.id === tab;
        return (
          <Link key={item.id} href={ledgerHref(code, item.id)} aria-current={on ? "page" : undefined} className={on ? "is-on" : ""} scroll={false}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
