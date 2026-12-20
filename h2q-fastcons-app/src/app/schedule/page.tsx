import { AppShell } from "@/components/layout/AppShell";
import { ScheduleBoard } from "@/components/manage/ScheduleBoard";

type Props = { searchParams: Promise<{ project?: string }> };

export default async function SchedulePage({ searchParams }: Props) {
  const { project } = await searchParams;
  return (
    <AppShell
      title="Tiến độ"
      wide
    >
      <ScheduleBoard initialProject={project || ""} />
    </AppShell>
  );
}
