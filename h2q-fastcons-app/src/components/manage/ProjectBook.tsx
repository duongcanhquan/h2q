"use client";

import { useEffect, useState } from "react";
import { ProjectDesk } from "@/components/manage/ProjectDesk";
import { ProjectDocuments } from "@/components/manage/ProjectDocuments";
import { QuoteView } from "@/components/manage/QuoteView";
import { getJson } from "@/lib/api/cache";

export function ProjectBook({ code }: { code: string }) {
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

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <ProjectDesk code={code} />
      <div className="space-y-4">
        <ProjectDocuments code={code} stacked />
        {price ? (
          <section id="du-toan" className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Dự toán hoặc báo giá</h2>
            <QuoteView code={code} />
          </section>
        ) : null}
      </div>
    </div>
  );
}
