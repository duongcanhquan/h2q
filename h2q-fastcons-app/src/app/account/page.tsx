import { AppShell } from "@/components/layout/AppShell";
import { AccountPanel } from "@/components/admin/AccountPanel";

export default function AccountPage() {
  return (
    <AppShell       title="Tài khoản"
      subtitle="Ảnh đại diện, họ tên hiển thị và mật khẩu của chính tài khoản đang đăng nhập."
    >
      <AccountPanel />
    </AppShell>
  );
}
