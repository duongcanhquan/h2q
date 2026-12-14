import { AppShell } from "@/components/layout/AppShell";
import { ProjectGrid } from "@/components/projects/ProjectGrid";

export default function DashboardPage() {
  return (
    <AppShell
      title="Công trình"
      subtitle="Nhật ký và phiếu khối lượng. Tạo công trình và hạng mục nằm ở Quản lý công trình."
      wide
    >
      <ProjectGrid />
    </AppShell>
  );
}
