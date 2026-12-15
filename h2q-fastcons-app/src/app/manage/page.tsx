import { AppShell } from "@/components/layout/AppShell";
import { ProjectOffice } from "@/components/manage/ProjectOffice";

export default function ManagePage() {
  return (
    <AppShell title="Sổ công trình" subtitle="Bấm một dòng để xem tóm tắt và sửa." wide>
      <ProjectOffice />
    </AppShell>
  );
}
