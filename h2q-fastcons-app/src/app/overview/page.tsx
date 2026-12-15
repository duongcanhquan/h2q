import { AppShell } from "@/components/layout/AppShell";
import { SystemBoard } from "@/components/admin/SystemBoard";

export default function OverviewPage() {
  return (
    <AppShell
      title="Bảng điều khiển"
      subtitle="Số của toàn hệ thống. Chỉ admin thấy màn này. Công trình từng người vẫn nằm ở mục Công trình, đúng phần được phân công."
      wide
    >
      <SystemBoard />
    </AppShell>
  );
}
