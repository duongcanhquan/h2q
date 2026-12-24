import { AppShell } from "@/components/layout/AppShell";
import { CatalogDesk } from "@/components/manage/CatalogDesk";

export default function SupplyPage() {
  return (
    <AppShell title="Nhà cung cấp" wide>
      <CatalogDesk />
    </AppShell>
  );
}
