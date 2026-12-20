import { AppShell } from "@/components/layout/AppShell";
import { DirectoryBoard } from "@/components/admin/DirectoryBoard";

export default function DirectoryPage() {
  return (
    <AppShell title="Kho dữ liệu">
      <DirectoryBoard />
    </AppShell>
  );
}
