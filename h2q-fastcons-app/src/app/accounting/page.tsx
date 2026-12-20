import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { LedgerBoard } from "@/components/manage/LedgerBoard";

export default function AccountingPage() {
  return (
    <AppShell title="Sổ kế toán" wide>
      <Suspense fallback={null}>
        <LedgerBoard />
      </Suspense>
    </AppShell>
  );
}
