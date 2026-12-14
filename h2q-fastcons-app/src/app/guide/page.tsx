import { AppShell } from "@/components/layout/AppShell";
import { UserGuide } from "@/components/guide/UserGuide";

export default function GuidePage() {
  return (
    <AppShell
      title="Hướng dẫn"
      subtitle="Làm lần lượt từ trên xuống. Không thấy một mục nghĩa là tài khoản chưa được giao quyền đó."
      wide
    >
      <UserGuide />
    </AppShell>
  );
}
