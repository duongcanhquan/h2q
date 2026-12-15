import { AppShell } from "@/components/layout/AppShell";
import { TimeBoard } from "@/components/manage/TimeBoard";

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const query = await searchParams;
  return (
    <AppShell title="Chấm công" wide>
      <TimeBoard projectCode={query.project || ""} />
    </AppShell>
  );
}
