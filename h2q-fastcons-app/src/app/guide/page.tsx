import { AppShell } from "@/components/layout/AppShell";
import { UserGuide } from "@/components/guide/UserGuide";

export default function GuidePage() {
  return (
    <AppShell
      title="Hướng dẫn"
      subtitle="Bấm đúng việc đang làm."
      wide
    >
      <UserGuide />
    </AppShell>
  );
}
