import { AppShell } from "@/components/layout/AppShell";
import { PaySetupBoard } from "@/components/manage/PaySetupBoard";

export default function PaySetupPage() {
  return (
    <AppShell title="Cài đặt lương" wide>
      <PaySetupBoard />
    </AppShell>
  );
}
