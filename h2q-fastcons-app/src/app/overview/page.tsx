import { AppShell } from "@/components/layout/AppShell";
import { SystemBoard } from "@/components/admin/SystemBoard";

export default function OverviewPage() {
  return (
    <AppShell
      title="Bảng điều khiển"
      subtitle="Admin thấy cả công ty. Kỹ sư, quản lý, kế toán và nhân sự thấy công trình được phân công, cùng phần nhân sự của chính mình."
      wide
    >
      <SystemBoard />
    </AppShell>
  );
}
