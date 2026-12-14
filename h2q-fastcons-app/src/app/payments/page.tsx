import { AppShell } from "@/components/layout/AppShell";
import { PaymentBoard } from "@/components/manage/PaymentBoard";

type Props = { searchParams: Promise<{ project?: string }> };

export default async function PaymentsPage({ searchParams }: Props) {
  const { project } = await searchParams;
  return (
    <AppShell title="Thanh toán" subtitle="Chỉ khối lượng nghiệm thu đã chấp nhận và phát sinh đã duyệt." wide>
      <PaymentBoard initialProject={project || ""} />
    </AppShell>
  );
}
