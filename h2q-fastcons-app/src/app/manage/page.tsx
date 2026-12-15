import { AppShell } from "@/components/layout/AppShell";
import { ProjectOffice } from "@/components/manage/ProjectOffice";

export default function ManagePage() {
  return (
    <AppShell title="Sổ công trình" subtitle="Lối tắt vào công trình đang quản lý, để cập nhật và xem tiến độ, báo cáo, hình ảnh, thông tin." wide>
      <ProjectOffice />
    </AppShell>
  );
}
