import { jsonError, type Db } from "@/lib/data/field";
import { loadAccess } from "@/lib/data/people";
import type { Json } from "@/lib/supabase/database.types";

export function surveyFailure(message: string) {
  const text = message.replace(/^.*ERROR:\s*/i, "").split("\n")[0].trim();
  return jsonError(text || "Không thực hiện được.", 400);
}

export async function surveyViewer(supabase: Db, userId: string) {
  const access = await loadAccess(supabase, userId);
  return {
    role: access.role,
    canQuote: access.role === "admin" || access.duties.includes("bao_gia"),
    manager: access.role === "admin" || access.duties.includes("quan_ly"),
  };
}

export async function callSurvey(supabase: Db, fn: "open_survey" | "assign_survey" | "save_survey_note" | "save_customer_quote" | "deploy_survey" | "reject_customer_quote", body: Json) {
  const result = await supabase.rpc(fn, { p_body: body });
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

export async function callSurveyId(supabase: Db, fn: "submit_survey" | "forward_survey" | "decline_survey", id: string) {
  const result = await supabase.rpc(fn, { p_id: id });
  if (result.error) throw new Error(result.error.message);
  return result.data;
}
