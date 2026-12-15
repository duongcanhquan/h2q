import { AppShell } from "@/components/layout/AppShell";
import { UserGuide } from "@/components/guide/UserGuide";

export default function GuidePage() {
  return (
    <AppShell
      title="Hướng dẫn"
      subtitle="Đọc đúng mục của việc đang làm. Tên nút trong bài trùng chữ trên màn hình."
      wide
    >
      <UserGuide />
    </AppShell>
  );
}
