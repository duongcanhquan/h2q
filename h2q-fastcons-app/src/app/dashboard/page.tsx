import { AppShell } from "@/components/layout/AppShell";
import { ProjectGrid } from "@/components/projects/ProjectGrid";

export default function DashboardPage() {
  return (
    <AppShell
      title="Công trình"
      subtitle="Chỉ hiện công trình tài khoản này được phân công. Bấm một tên để xem nhật ký, phiếu và các sổ."
      wide
    >
      <ProjectGrid />
    </AppShell>
  );
}
