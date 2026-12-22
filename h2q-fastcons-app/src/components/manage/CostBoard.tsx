"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson } from "@/lib/api/cache";

type Project = { name: string; project_name?: string };
type Report = {
  planned: number;
  executed: number;
  accepted: number;
  lateTasks: number;
  confirmedNet: number;
  ratesHidden?: boolean;
};

const money = (value: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value || 0);

export function CostBoard({ initialProject = "" }: { initialProject?: string }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load(code = project || initialProject) {
    const list = await getJson("/api/projects?all=1&lite=1");
    const projectsBody = (list.body || {}) as { message?: string; projects?: Project[] };
    if (!list.ok) throw new ApiError(projectsBody.message || "Không tải được công trình.", list.status);
    const rows = projectsBody.projects || [];
    setProjects(rows);
    const next = rows.some((row) => row.name === code) ? code : rows[0]?.name || "";
    setProject(next);
    if (!next) {
      setReport(null);
      return;
    }
    const res = await getJson(`/api/reports/cost?projectId=${encodeURIComponent(next)}`, true);
    const body = (res.body || {}) as Report & { message?: string };
    if (!res.ok) throw new ApiError(body.message || "Không đối chiếu được.", res.status);
    setReport(body);
  }

  useEffect(() => {
    load()
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không đối chiếu được."))
      .finally(() => setLoading(false));
  }, []);

  const cards = report
    ? [
        ["Kế hoạch", report.ratesHidden ? "—" : money(report.planned)],
        ["Đã thực hiện, đã duyệt", report.ratesHidden ? "—" : money(report.executed)],
        ["Đã nghiệm thu", report.ratesHidden ? "—" : money(report.accepted)],
        ["Hạng mục trễ", String(report.lateTasks)],
        ["Đã xác nhận thanh toán", report.ratesHidden ? "—" : money(report.confirmedNet)],
      ]
    : [];

  return (
    <div className="space-y-4">
      <label className="block max-w-sm space-y-1 text-sm">
        <span className="font-medium text-slate-700">Công trình</span>
        <select
          className="field"
          value={project}
          onChange={(event) => {
            const next = event.target.value;
            setProject(next);
            setError("");
            setLoading(true);
            load(next)
              .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không đối chiếu được."))
              .finally(() => setLoading(false));
          }}
        >
          {projects.map((row) => (
            <option key={row.name} value={row.name}>
              {row.project_name || row.name}
            </option>
          ))}
        </select>
      </label>
      {error ? <ErrorBanner message={error} /> : null}
      {loading ? (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="size-4 animate-spin" /> Đang đối chiếu…
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map(([label, value]) => (
          <article key={label} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
