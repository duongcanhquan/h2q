import { createSupabaseAdmin } from "@/lib/supabase/server";
import { readPages, type Db } from "@/lib/data/field";

// pay_terms chỉ mở cho nhân sự và kế toán; khối cần cho mọi màn chấm công đã qua cổng quyền.
function termsReader(fallback: Db): Db {
  try {
    return createSupabaseAdmin();
  } catch {
    return fallback;
  }
}

export async function khoiOfWorker(supabase: Db, workerId: string) {
  const found = await termsReader(supabase).from("pay_terms").select("khoi").eq("worker_id", workerId).maybeSingle();
  if (found.error) return "";
  return String((found.data as { khoi?: string | null } | null)?.khoi || "");
}

export async function khoiByWorker(supabase: Db) {
  const found = await readPages((start, end) => termsReader(supabase).from("pay_terms").select("worker_id, khoi").range(start, end));
  return new Map(((found.error ? [] : found.data || []) as { worker_id: string; khoi?: string | null }[]).map((row) => [row.worker_id, row.khoi || ""]));
}
