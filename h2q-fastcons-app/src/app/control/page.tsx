import { AppShell } from "@/components/layout/AppShell";
import { ControlBoard } from "@/components/manage/ControlBoard";

export default function ControlPage() {
  return (
    <AppShell title="Điều hành đội" subtitle="Đội, máy, người. Dành cho admin và nhân sự." wide>
      <ControlBoard />
    </AppShell>
  );
}
