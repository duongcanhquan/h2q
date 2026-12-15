import { AppShell } from "@/components/layout/AppShell";
import { ProjectGrid } from "@/components/projects/ProjectGrid";

export default function DashboardPage() {
  return (
    <AppShell
      title="Công trình"
      subtitle="Công trình được giao. Mép phải để chọn."
      wide
    >
      <ProjectGrid />
    </AppShell>
  );
}
