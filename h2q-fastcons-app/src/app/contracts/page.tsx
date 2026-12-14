import { AppShell } from "@/components/layout/AppShell";
import { ContractBoard } from "@/components/manage/ContractBoard";

type Props = { searchParams: Promise<{ project?: string }> };

export default async function ContractsPage({ searchParams }: Props) {
  const { project } = await searchParams;
  return (
    <AppShell title="Giao thầu" subtitle="Thầu phụ và hợp đồng giao thầu." wide>
      <ContractBoard projectCode={project || ""} />
    </AppShell>
  );
}
