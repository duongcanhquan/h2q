import { AppShell } from "@/components/layout/AppShell";
import { PendingApprovalsList } from "@/components/approvals/PendingApprovalsList";

export default function ApprovalsPage() {
  return (
    <AppShell
      title="Xác nhận số"
      subtitle="Số kỹ sư đã ghi. Nghiệm thu đã xác nhận mới được thanh toán."
      backHref="/dashboard"
      wide
    >
      <PendingApprovalsList />
    </AppShell>
  );
}
