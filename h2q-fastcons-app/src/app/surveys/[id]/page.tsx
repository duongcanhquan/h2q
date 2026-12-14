import { AppShell } from "@/components/layout/AppShell";
import { InspectionBoard } from "@/components/survey/InspectionBoard";

type Props = { params: Promise<{ id: string }> };

export default async function InspectionPage({ params }: Props) {
  const { id } = await params;
  return (
    <AppShell title="Kiểm tra thực địa" subtitle="Ghi vấn đề, ảnh và cách triển khai của gói này." wide>
      <InspectionBoard id={id} />
    </AppShell>
  );
}
