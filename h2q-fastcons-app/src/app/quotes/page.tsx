import { AppShell } from "@/components/layout/AppShell";
import { QuoteBoard } from "@/components/manage/QuoteBoard";

export default function QuotesPage() {
  return (
    <AppShell title="Báo giá mua" subtitle="Giá nhà cung cấp." wide>
      <QuoteBoard />
    </AppShell>
  );
}
