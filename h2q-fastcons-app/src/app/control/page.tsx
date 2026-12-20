import { AppShell } from "@/components/layout/AppShell";
import { ControlBoard } from "@/components/manage/ControlBoard";

export default function ControlPage() {
  return (
    <AppShell title="Điều hành đội" wide>
      <ControlBoard />
    </AppShell>
  );
}
