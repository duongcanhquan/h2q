"use client";

import { useEffect, useState } from "react";
import { TimeBoard } from "@/components/manage/TimeBoard";
import { MineClock } from "@/components/manage/MineClock";
import { MonthClock } from "@/components/manage/MonthClock";
import { LeaveBoard } from "@/components/manage/LeaveBoard";
import { getJson } from "@/lib/api/cache";

type Tab = "toi" | "cong_nhan" | "thang" | "nghi";

export function ClockDesk({ projectCode }: { projectCode: string }) {
  const [tab, setTab] = useState<Tab>("toi");
  const [role, setRole] = useState("");
  const [duties, setDuties] = useState<string[]>([]);

  useEffect(() => {
    void getJson("/api/auth/session")
      .then((entry) => {
        const body = (entry.body || {}) as { app_role?: string; duties?: string[] };
        setRole(body.app_role || "");
        setDuties(Array.isArray(body.duties) ? body.duties : []);
      })
      .catch(() => undefined);
  }, []);

  const canMarkWorkers = role === "superadmin" || duties.includes("thi_cong") || duties.includes("kiem_soat") || duties.includes("quan_ly");
  const canMonth = role === "superadmin" || duties.includes("nhan_su") || duties.includes("duyet_cong");
  const tabs: { id: Tab; label: string }[] = [
    { id: "toi", label: "Của tôi" },
    ...(canMarkWorkers ? [{ id: "cong_nhan" as const, label: "Công nhân" }] : []),
    ...(canMonth ? [{ id: "thang" as const, label: "Tổng kết tháng" }, { id: "nghi" as const, label: "Ngày nghỉ" }] : []),
  ];

  return (
    <div className="space-y-3">
      <div role="tablist" className="clock-tabs">
        {tabs.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)} className={tab === item.id ? "clock-tab is-on" : "clock-tab"}>
            {item.label}
          </button>
        ))}
      </div>
      {tab === "toi" ? <MineClock /> : null}
      {tab === "cong_nhan" && canMarkWorkers ? <TimeBoard projectCode={projectCode} /> : null}
      {tab === "thang" && canMonth ? <MonthClock /> : null}
      {tab === "nghi" && canMonth ? <LeaveBoard /> : null}
    </div>
  );
}
