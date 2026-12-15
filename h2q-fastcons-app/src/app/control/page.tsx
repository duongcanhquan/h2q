import { AppShell } from "@/components/layout/AppShell";
import { ControlBoard } from "@/components/manage/ControlBoard";

export default function ControlPage() {
  return (
    <AppShell title="Điều hành đội" subtitle="Xếp đội, giao việc, máy và danh sách người. Giờ vào ra nằm ở Chấm công. Đây không phải chỗ duyệt phiếu." wide>
      <ControlBoard />
    </AppShell>
  );
}
