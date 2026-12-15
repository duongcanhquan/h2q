import { AppShell } from "@/components/layout/AppShell";
import { ClientQuoteBoard } from "@/components/manage/ClientQuoteBoard";

type Props = { searchParams: Promise<{ project?: string }> };

export default async function ClientQuotePage({ searchParams }: Props) {
  const { project } = await searchParams;
  return (
    <AppShell title="Báo giá" subtitle="Bìa, tổng hợp, chi tiết. Xuất Excel." wide>
      <ClientQuoteBoard initialProject={project || ""} />
    </AppShell>
  );
}
