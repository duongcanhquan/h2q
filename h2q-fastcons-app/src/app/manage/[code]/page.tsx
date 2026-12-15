import { AppShell } from "@/components/layout/AppShell";
import { ProjectCompletion } from "@/components/manage/ProjectCompletion";
import { ProjectDesk } from "@/components/manage/ProjectDesk";
import { ProjectDocuments } from "@/components/manage/ProjectDocuments";
import { ProjectJournal } from "@/components/manage/ProjectJournal";
import { ProjectLinks } from "@/components/manage/ProjectLinks";
import { ProjectPhotos } from "@/components/manage/ProjectPhotos";
import { ProjectReport } from "@/components/manage/ProjectReport";
import { QuoteView } from "@/components/manage/QuoteView";
import { SiteDay } from "@/components/report/SiteDay";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ tab?: string }> };

export default async function ManageProjectPage({ params, searchParams }: Props) {
  const { code } = await params;
  const { tab } = await searchParams;
  const projectCode = decodeURIComponent(code);
  const named = new Set(["bao-cao", "nhat-ky", "anh", "hoan-thanh", "tai-lieu", "gia"]);
  const current = tab === "so" || tab === "thong-tin" ? "thong-tin" : tab && named.has(tab) ? tab : "ngay";
  return (
    <AppShell title="Quản lý công trình" subtitle={projectCode} backHref={`/dashboard?project=${encodeURIComponent(projectCode)}`} wide>
      <ProjectLinks code={projectCode} tab={current} />
      {current === "ngay" ? <SiteDay projectId={projectCode} /> : null}
      {current === "bao-cao" ? <ProjectReport code={projectCode} /> : null}
      {current === "nhat-ky" ? <ProjectJournal code={projectCode} /> : null}
      {current === "anh" ? <ProjectPhotos code={projectCode} /> : null}
      {current === "hoan-thanh" ? <ProjectCompletion code={projectCode} /> : null}
      {current === "tai-lieu" ? <ProjectDocuments code={projectCode} /> : null}
      {current === "thong-tin" ? <ProjectDesk code={projectCode} /> : null}
      {current === "gia" ? <QuoteView code={projectCode} /> : null}
    </AppShell>
  );
}
