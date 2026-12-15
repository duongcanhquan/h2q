import { AppShell } from "@/components/layout/AppShell";
import { SystemBoard } from "@/components/admin/SystemBoard";

export default function OverviewPage() {
  return (
    <AppShell
      title="Bảng điều khiển"
      wide
    >
      <SystemBoard />
    </AppShell>
  );
}
