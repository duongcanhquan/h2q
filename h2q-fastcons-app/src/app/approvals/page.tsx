import { AppShell } from "@/components/layout/AppShell";
import { PendingApprovalsList } from "@/components/approvals/PendingApprovalsList";

export default function ApprovalsPage() {
  return (
    <AppShell
      title="Duyệt phiếu khối lượng"
      subtitle="Chỉ duyệt phiếu hiện trường đã gửi. Thực hiện ghi số đã làm. Nghiệm thu mới chứng nhận để thanh toán. Không duyệt nhật ký, báo giá hay tiền."
      backHref="/dashboard"
      wide
    >
      <PendingApprovalsList />
    </AppShell>
  );
}
