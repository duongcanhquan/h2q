import { AppShell } from "@/components/layout/AppShell";
import { StockBoard } from "@/components/manage/StockBoard";

export default function StockPage() {
  return (
    <AppShell title="Kho" subtitle="Nhập kho, xuất, tồn và thiết bị." wide>
      <StockBoard />
    </AppShell>
  );
}
