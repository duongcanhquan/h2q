import { AppShell } from "@/components/layout/AppShell";
import { SupplyBoard } from "@/components/manage/SupplyBoard";

export default function SupplyPage() {
  return (
    <AppShell title="Nhà cung cấp" subtitle="Danh bạ, giá nguyên liệu và định mức." wide>
      <SupplyBoard />
    </AppShell>
  );
}
