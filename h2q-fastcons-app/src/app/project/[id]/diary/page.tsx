import { AppShell } from "@/components/layout/AppShell";
import { SiteDay } from "@/components/report/SiteDay";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
};

export default async function ProjectDiaryPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { from } = await searchParams;
  const projectId = decodeURIComponent(id);
  const backHref = from === "manage"
    ? `/manage/${encodeURIComponent(projectId)}`
    : `/dashboard?project=${encodeURIComponent(projectId)}`;

  return (
    <AppShell title="Ngày công trường" backHref={backHref}>
      <SiteDay projectId={projectId} />
    </AppShell>
  );
}
