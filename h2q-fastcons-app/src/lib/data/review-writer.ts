import type { Db } from "@/lib/data/field";
import { createSupabaseAdmin } from "@/lib/supabase/server";

// RLS của attendance chỉ mở cho thành viên công trình.
// Chỉ gọi sau khi route đã kiểm quyền, và phải tự kiểm tháng đã chốt.
export function reviewWriter(fallback: Db): Db {
  try {
    return createSupabaseAdmin();
  } catch {
    return fallback;
  }
}
