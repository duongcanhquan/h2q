import { AppShell } from "@/components/layout/AppShell";
import { AccountPanel } from "@/components/admin/AccountPanel";

export default function AccountPage() {
  return (
    <AppShell       title="Tài khoản"
    >
      <AccountPanel />
    </AppShell>
  );
}
