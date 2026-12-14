import { AppShell } from "@/components/layout/AppShell";
import { ChangeBoard } from "@/components/manage/ChangeBoard";

type Props = { searchParams: Promise<{ project?: string }> };

export default async function ChangesPage({ searchParams }: Props) {
  const { project } = await searchParams;
  return (
    <AppShell title="Phát sinh" subtitle="Theo dõi thay đổi phạm vi và phát sinh." wide>
      <ChangeBoard projectCode={project || ""} />
    </AppShell>
  );
}
