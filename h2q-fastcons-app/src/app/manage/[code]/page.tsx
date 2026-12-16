import { AppShell } from "@/components/layout/AppShell";
import { DayHistory } from "@/components/manage/DayHistory";
import { ProjectBook } from "@/components/manage/ProjectBook";
import { ProjectLinks } from "@/components/manage/ProjectLinks";
import { ProjectReport } from "@/components/manage/ProjectReport";
import { SiteDay } from "@/components/report/SiteDay";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ tab?: string }> };

export default async function ManageProjectPage({ params, searchParams }: Props) {
  const { code } = await params;
  const { tab } = await searchParams;
  const projectCode = decodeURIComponent(code);
  const files = new Set(["tai-lieu", "so", "thong-tin", "gia", "anh", "hoan-thanh"]);
  const current = tab === "bao-cao" ? "bao-cao" : tab && files.has(tab) ? "tai-lieu" : "ngay";
  return (
    <AppShell title="Quản lý công trình" subtitle={projectCode} backHref={`/dashboard?project=${encodeURIComponent(projectCode)}`} wide>
      <ProjectLinks code={projectCode} tab={current} />
      {current === "ngay" ? (
        <div className="space-y-3">
          <DayHistory code={projectCode} />
          <SiteDay projectId={projectCode} />
        </div>
      ) : null}
      {current === "bao-cao" ? <ProjectReport code={projectCode} /> : null}
      {current === "tai-lieu" ? <ProjectBook code={projectCode} /> : null}
    </AppShell>
  );
}
