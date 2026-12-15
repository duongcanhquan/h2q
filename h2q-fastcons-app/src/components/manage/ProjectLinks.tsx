"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getJson } from "@/lib/api/cache";

export const LEDGER_TABS: { id: string; label: string; priced?: boolean }[] = [
  { id: "ngay", label: "Tiến độ" },
  { id: "nhat-ky", label: "Nhật ký" },
  { id: "anh", label: "Hình ảnh" },
  { id: "hoan-thanh", label: "Báo cáo hoàn thành" },
  { id: "tai-lieu", label: "Tài liệu" },
  { id: "thong-tin", label: "Thông tin" },
  { id: "bao-cao", label: "Báo cáo" },
  { id: "gia", label: "Dự toán hoặc báo giá", priced: true },
];

export function ledgerHref(code: string, tab: string) {
  const base = `/manage/${encodeURIComponent(code)}`;
  if (!tab || tab === "ngay") return base;
  return `${base}?tab=${encodeURIComponent(tab)}`;
}

export function ProjectLinks({ code, tab }: { code: string; tab: string }) {
  const [price, setPrice] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void getJson("/api/auth/session").then((entry) => {
        const body = (entry.body || {}) as { app_role?: string; duties?: string[] };
        setPrice(body.app_role === "admin" || (body.duties || []).includes("bao_gia"));
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const tabs = LEDGER_TABS.filter((item) => !item.priced || price);
  return (
    <nav className="desk-tabs sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 mb-4 lg:top-0" aria-label="Sổ công trình">
      {tabs.map((item) => {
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
