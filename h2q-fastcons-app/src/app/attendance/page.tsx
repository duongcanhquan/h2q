import { AppShell } from "@/components/layout/AppShell";
import { ClockDesk } from "@/components/manage/ClockDesk";

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const query = await searchParams;
  return (
    <AppShell title="Chấm công" wide>
      <ClockDesk projectCode={query.project || ""} />
    </AppShell>
  );
}
