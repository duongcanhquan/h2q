import { AppShell } from "@/components/layout/AppShell";
import { UserAdmin } from "@/components/admin/UserAdmin";

export default function UsersPage() {
  return (
    <AppShell
      title="Người dùng"
      subtitle="Danh sách, thêm người và phân quyền."
      wide
    >
      <UserAdmin />
    </AppShell>
  );
}
