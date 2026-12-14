import { AppShell } from "@/components/layout/AppShell";
import { CostBoard } from "@/components/manage/CostBoard";

type Props = { searchParams: Promise<{ project?: string }> };

export default async function CostPage({ searchParams }: Props) {
  const { project } = await searchParams;
  return (
    <AppShell
      title="Báo cáo"
      subtitle="Kế hoạch, khối lượng đã duyệt, nghiệm thu đã chứng nhận, hạng mục trễ và tiền đã xác nhận thanh toán."
      wide
    >
      <CostBoard initialProject={project || ""} />
    </AppShell>
  );
}
