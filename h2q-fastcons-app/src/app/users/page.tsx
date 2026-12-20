import { AppShell } from "@/components/layout/AppShell";
import { UserAdmin } from "@/components/admin/UserAdmin";

export default function UsersPage() {
  return (
    <AppShell
      title="Người dùng"
      wide
    >
      <UserAdmin />
    </AppShell>
  );
}
