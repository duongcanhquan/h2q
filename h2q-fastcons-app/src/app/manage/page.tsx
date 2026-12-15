import { AppShell } from "@/components/layout/AppShell";
import { ProjectOffice } from "@/components/manage/ProjectOffice";

export default function ManagePage() {
  return (
    <AppShell title="Sổ công trình" subtitle="Mở dự án, đầu mục, khối lượng." wide>
      <ProjectOffice />
    </AppShell>
  );
}
