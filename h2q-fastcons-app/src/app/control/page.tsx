import { AppShell } from "@/components/layout/AppShell";
import { ControlBoard } from "@/components/manage/ControlBoard";

export default function ControlPage() {
  return (
    <AppShell title="Điều hành đội" subtitle="Đội, máy, người. Quyền đăng nhập đặt ở Người dùng." wide>
      <ControlBoard />
    </AppShell>
  );
}
