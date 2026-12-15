import { AppShell } from "@/components/layout/AppShell";
import { TimeBoard } from "@/components/manage/TimeBoard";

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const query = await searchParams;
  return (
    <AppShell title="Chấm công" subtitle="Giờ vào ra. Ca chuẩn 07:30–17:00." wide>
      <TimeBoard projectCode={query.project || ""} />
    </AppShell>
  );
}
