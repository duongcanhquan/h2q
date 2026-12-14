import { AppShell } from "@/components/layout/AppShell";
import { ScheduleBoard } from "@/components/manage/ScheduleBoard";

type Props = { searchParams: Promise<{ project?: string }> };

export default async function SchedulePage({ searchParams }: Props) {
  const { project } = await searchParams;
  return (
    <AppShell
      title="Tiến độ"
      subtitle="Ngày bắt đầu và kết thúc của từng hạng mục. Quá ngày kết thúc mà chưa xong thì là trễ."
      wide
    >
      <ScheduleBoard initialProject={project || ""} />
    </AppShell>
  );
}
