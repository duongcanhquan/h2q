import { AppShell } from "@/components/layout/AppShell";
import { ProjectGrid } from "@/components/projects/ProjectGrid";

export default function DashboardPage() {
  return (
    <AppShell
      title="Công trình"
      subtitle="Tên công trình nằm cột bên phải. Bấm một tên để xem nhật ký, phiếu và các sổ theo dõi."
      wide
    >
      <ProjectGrid />
    </AppShell>
  );
}
