import { AppShell } from "@/components/layout/AppShell";
import { DirectoryBoard } from "@/components/admin/DirectoryBoard";

export default function DirectoryPage() {
  return (
    <AppShell title="Kho dữ liệu" subtitle="Khách, thầu, nhà cung cấp, người.">
      <DirectoryBoard />
    </AppShell>
  );
}
