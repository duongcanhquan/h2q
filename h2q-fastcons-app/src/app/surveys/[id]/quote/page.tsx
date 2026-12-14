import { AppShell } from "@/components/layout/AppShell";
import { PackageQuoteBoard } from "@/components/survey/PackageQuoteBoard";

type Props = { params: Promise<{ id: string }> };

export default async function PackageQuotePage({ params }: Props) {
  const { id } = await params;
  return (
    <AppShell title="Báo giá của gói" subtitle="Bên trái là ảnh thực địa. Bên phải là hạng mục và đơn giá. Điện thoại xếp ảnh ở trên." wide>
      <PackageQuoteBoard id={id} />
    </AppShell>
  );
}
