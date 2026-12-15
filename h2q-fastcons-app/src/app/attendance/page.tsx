import { AppShell } from "@/components/layout/AppShell";
import { TimeBoard } from "@/components/manage/TimeBoard";

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const query = await searchParams;
  return (
    <AppShell title="Chấm công" subtitle="Giờ vào, giờ ra của kỹ sư và công nhân trên công trình. Không phải nhật ký, không phải phiếu khối lượng." wide>
      <TimeBoard projectCode={query.project || ""} />
    </AppShell>
  );
}
