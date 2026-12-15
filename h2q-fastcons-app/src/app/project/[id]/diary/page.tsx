import { AppShell } from "@/components/layout/AppShell";
import { SiteDay } from "@/components/report/SiteDay";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function ProjectDiaryPage({ params }: Props) {
  const { id } = await params;
  const projectId = decodeURIComponent(id);

  return (
    <AppShell title="Ngày công trường" backHref="/dashboard">
      <SiteDay projectId={projectId} />
    </AppShell>
  );
}
