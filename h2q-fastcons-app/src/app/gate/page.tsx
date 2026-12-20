import { AppShell } from "@/components/layout/AppShell";
import { GateBoard } from "@/components/manage/GateBoard";

export default function GatePage() {
  return (
    <AppShell title="Hồ sơ vào cổng" subtitle="Giấy tờ, danh sách người và xe. Chỉ ghi nhận, không chặn chạy việc." wide>
      <GateBoard />
    </AppShell>
  );
}
