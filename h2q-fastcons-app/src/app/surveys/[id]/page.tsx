import { AppShell } from "@/components/layout/AppShell";
import { InspectionBoard } from "@/components/survey/InspectionBoard";

type Props = { params: Promise<{ id: string }> };

export default async function InspectionPage({ params }: Props) {
  const { id } = await params;
  return (
    <AppShell title="Thực địa" subtitle="Khu vực, vấn đề, ảnh. Chưa có đơn giá." wide>
      <InspectionBoard id={id} />
    </AppShell>
  );
}
