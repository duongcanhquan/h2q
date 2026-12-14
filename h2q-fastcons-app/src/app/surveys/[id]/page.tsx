import { AppShell } from "@/components/layout/AppShell";
import { InspectionBoard } from "@/components/survey/InspectionBoard";

type Props = { params: Promise<{ id: string }> };

export default async function InspectionPage({ params }: Props) {
  const { id } = await params;
  return (
    <AppShell title="Kiểm tra thực địa" subtitle="Ba bước: khu vực, vấn đề, rồi ảnh kèm ghi chú. Không nhập đơn giá ở đây." wide>
      <InspectionBoard id={id} />
    </AppShell>
  );
}
