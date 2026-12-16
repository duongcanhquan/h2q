import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { LedgerBoard } from "@/components/manage/LedgerBoard";

export default function AccountingPage() {
  return (
    <AppShell title="Sổ cái" subtitle="Kế toán viên ghi chứng từ. Kế toán trưởng và giám đốc chốt sổ và kiểm soát." wide>
      <Suspense fallback={null}>
        <LedgerBoard />
      </Suspense>
    </AppShell>
  );
}
