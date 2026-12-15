import { AppShell } from "@/components/layout/AppShell";
import { FollowBoard } from "@/components/manage/FollowBoard";

type Props = { searchParams: Promise<{ project?: string }> };

export default async function ReportsPage({ searchParams }: Props) {
  const { project } = await searchParams;
  return (
    <AppShell title="Báo cáo" subtitle="Việc đã báo cáo và ảnh." wide>
      <FollowBoard initialProject={project || ""} />
    </AppShell>
  );
}
