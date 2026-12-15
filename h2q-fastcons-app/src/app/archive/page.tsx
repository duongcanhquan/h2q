import { AppShell } from "@/components/layout/AppShell";
import { ArchiveBoard } from "@/components/manage/ArchiveBoard";

export default function ArchivePage() {
  return (
    <AppShell title="Hồ sơ" subtitle="Ảnh và tệp." wide>
      <ArchiveBoard />
    </AppShell>
  );
}
