import { AppShell } from "@/components/layout/AppShell";
import { DayPicker } from "@/components/report/DayPicker";

export default function DayPage() {
  return (
    <AppShell title="Báo cáo ngày">
      <DayPicker />
    </AppShell>
  );
}
