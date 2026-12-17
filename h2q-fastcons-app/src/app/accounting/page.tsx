import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { LedgerBoard } from "@/components/manage/LedgerBoard";

export default function AccountingPage() {
  return (
    <AppShell title="Sổ kế toán" subtitle="Ghi chứng từ, xem sổ và báo cáo. Kế toán trưởng mới thấy kiểm soát." wide>
      <Suspense fallback={null}>
        <LedgerBoard />
      </Suspense>
    </AppShell>
  );
}
