import { AppShell } from "@/components/layout/AppShell";
import { PackageQuoteBoard } from "@/components/survey/PackageQuoteBoard";

type Props = { params: Promise<{ id: string }> };

export default async function PackageQuotePage({ params }: Props) {
  const { id } = await params;
  return (
    <AppShell title="Báo giá của gói" subtitle="Khung giá bám đúng các vấn đề đã kiểm tra của gói." wide>
      <PackageQuoteBoard id={id} />
    </AppShell>
  );
}
