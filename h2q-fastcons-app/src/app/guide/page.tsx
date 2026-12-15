import { AppShell } from "@/components/layout/AppShell";
import { UserGuide } from "@/components/guide/UserGuide";

export default function GuidePage() {
  return (
    <AppShell
      title="Hướng dẫn"
      subtitle="Mỗi phần làm gì và làm ra sao."
      wide
    >
      <UserGuide />
    </AppShell>
  );
}
