import { NextResponse } from "next/server";
import { createSupabaseServer, verifySession } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const supabase = await createSupabaseServer();
    const session = await verifySession(supabase);
    if (!session) return NextResponse.json({ authenticated: false }, { status: 401 });
    const profile = await supabase
      .from("profiles")
      .select("full_name, email, app_role")
      .eq("id", session.id)
      .maybeSingle();
    return NextResponse.json({
      authenticated: true,
      user: profile.data?.email || session.email,
      full_name: profile.data?.full_name || session.email,
      app_role: profile.data?.app_role || "engineer",
    });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 503 });
  }
}
