import { AppShell } from "@/components/layout/AppShell";
import { PackageBoard } from "@/components/manage/PackageBoard";

export default function PackagesPage() {
  return (
    <AppShell title="Gói việc" wide>
      <PackageBoard />
    </AppShell>
  );
}
