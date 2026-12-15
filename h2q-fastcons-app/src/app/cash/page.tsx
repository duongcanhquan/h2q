import { AppShell } from "@/components/layout/AppShell";
import { CashBoard } from "@/components/manage/CashBoard";

type Props = { searchParams: Promise<{ book?: string }> };

export default async function CashPage({ searchParams }: Props) {
  const { book } = await searchParams;
  return (
    <AppShell title="Sổ quỹ" subtitle="Thu, chi, tồn. Không chi quá tồn." wide>
      <CashBoard initialBook={book || ""} />
    </AppShell>
  );
}
