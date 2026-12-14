import { AppShell } from "@/components/layout/AppShell";
import { UserGuide } from "@/components/guide/UserGuide";

export default function GuidePage() {
  return (
    <AppShell
      title="Hướng dẫn"
      subtitle="Đọc mục lục theo nhóm menu. Không thấy một mục nghĩa là ô chức năng đó chưa được tích."
      wide
    >
      <UserGuide />
    </AppShell>
  );
}
