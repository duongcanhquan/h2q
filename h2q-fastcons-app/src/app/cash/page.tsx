import { AppShell } from "@/components/layout/AppShell";
import { CashBoard } from "@/components/manage/CashBoard";

type Props = { searchParams: Promise<{ book?: string }> };

export default async function CashPage({ searchParams }: Props) {
  const { book } = await searchParams;
  return (
    <AppShell title="Sổ quỹ" subtitle="Phiếu thu, phiếu chi và tồn quỹ. Chi không được vượt số tiền đang có." wide>
      <CashBoard initialBook={book || ""} />
    </AppShell>
  );
}
