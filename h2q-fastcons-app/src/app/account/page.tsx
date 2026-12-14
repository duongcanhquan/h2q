import { AppShell } from "@/components/layout/AppShell";
import { AccountPanel } from "@/components/admin/AccountPanel";

export default function AccountPage() {
  return (
    <AppShell title="Tài khoản" wide>
      <section className="space-y-1 pb-3">
        <h2 className="text-xl font-bold text-[#141b24]">Tài khoản của tôi</h2>
        <p className="text-sm text-slate-600">Xem vai trò và đổi mật khẩu khi đã đăng nhập.</p>
      </section>
      <AccountPanel />
    </AppShell>
  );
}
