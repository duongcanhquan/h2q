import { AppShell } from "@/components/layout/AppShell";
import { EstimateBoard } from "@/components/manage/EstimateBoard";

type Props = { searchParams: Promise<{ project?: string }> };

export default async function EstimatePage({ searchParams }: Props) {
  const { project } = await searchParams;
  return (
    <AppShell title="Dự toán" subtitle="Mẫu, thêm bớt dòng, xuất Excel." wide>
      <EstimateBoard initialProject={project || ""} />
    </AppShell>
  );
}
