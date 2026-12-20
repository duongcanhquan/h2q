import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { MoneyDesk } from "@/components/manage/MoneyDesk";

type Props = { searchParams: Promise<{ book?: string }> };

export default async function CashPage({ searchParams }: Props) {
  const { book } = await searchParams;
  return (
    <AppShell title="Tiền" wide>
      <Suspense fallback={null}>
        <MoneyDesk initialBook={book || ""} />
      </Suspense>
    </AppShell>
  );
}
