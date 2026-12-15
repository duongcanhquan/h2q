import { AppShell } from "@/components/layout/AppShell";
import { PackageQuoteBoard } from "@/components/survey/PackageQuoteBoard";

type Props = { params: Promise<{ id: string }> };

export default async function PackageQuotePage({ params }: Props) {
  const { id } = await params;
  return (
    <AppShell title="Báo giá gói" subtitle="Ảnh thực địa và đơn giá." wide>
      <PackageQuoteBoard id={id} />
    </AppShell>
  );
}
