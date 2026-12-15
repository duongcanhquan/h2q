import { AppShell } from "@/components/layout/AppShell";
import { TimeBoard } from "@/components/manage/TimeBoard";

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const query = await searchParams;
  return (
    <AppShell title="Chấm công" subtitle="Khách hàng, công trình, rồi giờ của người đang làm." wide>
      <TimeBoard projectCode={query.project || ""} />
    </AppShell>
  );
}
