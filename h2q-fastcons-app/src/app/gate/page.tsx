import { AppShell } from "@/components/layout/AppShell";
import { GateBoard } from "@/components/manage/GateBoard";

export default function GatePage() {
  return (
    <AppShell title="Hồ sơ vào cổng" wide>
      <GateBoard />
    </AppShell>
  );
}
