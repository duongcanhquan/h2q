"use client";

import { useEffect, useState } from "react";
import { TimeBoard } from "@/components/manage/TimeBoard";
import { MineClock } from "@/components/manage/MineClock";
import { MonthClock } from "@/components/manage/MonthClock";

type Tab = "toi" | "cong_nhan" | "thang";

export function ClockDesk({ projectCode }: { projectCode: string }) {
  const [tab, setTab] = useState<Tab>("toi");
  const [role, setRole] = useState("");
  const [duties, setDuties] = useState<string[]>([]);

  useEffect(() => {
    void fetch("/api/auth/session", { credentials: "include" })
      .then((response) => response.json())
      .then((body: { app_role?: string; duties?: string[] }) => {
        setRole(body.app_role || "");
        setDuties(Array.isArray(body.duties) ? body.duties : []);
      })
      .catch(() => undefined);
  }, []);

  const canMarkWorkers = role === "admin" || duties.includes("thi_cong") || duties.includes("kiem_soat") || duties.includes("quan_ly");
  const canMonth = role === "admin" || duties.includes("nhan_su");
  const tabs: { id: Tab; label: string }[] = [
    { id: "toi", label: "Của tôi" },
    ...(canMarkWorkers ? [{ id: "cong_nhan" as const, label: "Công nhân" }] : []),
    ...(canMonth ? [{ id: "thang" as const, label: "Tổng kết tháng" }] : []),
  ];

  return (
    <div className="space-y-3">
      <div className="phone-actions flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`btn min-h-14 min-w-[6.5rem] flex-1 text-lg ${tab === item.id ? "btn-primary" : "btn-secondary"}`}>
            {item.label}
          </button>
        ))}
      </div>
      {tab === "toi" ? <MineClock /> : null}
      {tab === "cong_nhan" && canMarkWorkers ? <TimeBoard projectCode={projectCode} /> : null}
      {tab === "thang" && canMonth ? <MonthClock /> : null}
    </div>
  );
}
