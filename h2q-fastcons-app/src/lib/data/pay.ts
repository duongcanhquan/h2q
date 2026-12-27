import { defaultPaySetup, marksFromSetup, setupFromRow, type PaySetup } from "../construction/pay-setup.ts";
import type { Db } from "./field.ts";

let setupMemo: { at: number; value: PaySetup } | null = null;
const SETUP_TTL_MS = 60_000;

export function clearPaySetupMemo() {
  setupMemo = null;
}

export async function loadPaySetup(supabase: Db): Promise<PaySetup> {
  if (setupMemo && Date.now() - setupMemo.at < SETUP_TTL_MS) return setupMemo.value;
  const row = await supabase.from("pay_setup").select("*").eq("id", "default").maybeSingle();
  if (row.error || !row.data) return defaultPaySetup();
  const value = setupFromRow(row.data as Record<string, unknown>);
  setupMemo = { at: Date.now(), value };
  return value;
}

export async function loadShiftMarks(supabase: Db) {
  return marksFromSetup(await loadPaySetup(supabase));
}
