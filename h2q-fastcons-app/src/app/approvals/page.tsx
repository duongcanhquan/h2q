import { AppShell } from "@/components/layout/AppShell";
import { PendingApprovalsList } from "@/components/approvals/PendingApprovalsList";

export default function ApprovalsPage() {
  return (
    <AppShell
      title="Xác nhận số"
      backHref="/dashboard"
      wide
    >
      <PendingApprovalsList />
    </AppShell>
  );
}
