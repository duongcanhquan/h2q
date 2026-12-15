import { AppShell } from "@/components/layout/AppShell";
import { SearchBoard } from "@/components/manage/SearchBoard";

export default function SearchPage() {
  return (
    <AppShell title="Tìm kiếm" subtitle="Hạng mục, phiếu, hồ sơ." wide>
      <SearchBoard />
    </AppShell>
  );
}
