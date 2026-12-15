import { AppShell } from "@/components/layout/AppShell";
import { ProjectGrid } from "@/components/projects/ProjectGrid";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const query = await searchParams;
  return (
    <AppShell
      title="Quản lý công trình"
      wide
    >
      <ProjectGrid projectCode={query.project || ""} />
    </AppShell>
  );
}
