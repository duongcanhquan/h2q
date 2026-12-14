import { createClient } from "@supabase/supabase-js";
import type { JWK } from "@supabase/auth-js";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import type { Database } from "@/lib/supabase/database.types";

export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";
  return { url, key, configured: Boolean(url && key) };
}

const JWKS_TTL_MS = 10 * 60 * 1000;
let jwksCache: { at: number; keys: JWK[] } | null = null;

async function loadJwks(url: string) {
  const now = Date.now();
  if (jwksCache && now - jwksCache.at < JWKS_TTL_MS) return jwksCache.keys;
  const response = await fetch(`${url.replace(/\/$/, "")}/auth/v1/.well-known/jwks.json`);
  if (!response.ok) return jwksCache?.keys ?? [];
  const body = (await response.json()) as { keys?: JWK[] };
  const keys = Array.isArray(body.keys) ? body.keys : [];
  if (keys.length) jwksCache = { at: now, keys };
  return keys.length ? keys : (jwksCache?.keys ?? []);
}

type ClaimsClient = {
  auth: {
    getClaims: (
      jwt?: string,
      options?: { jwks?: { keys: JWK[] } },
    ) => Promise<{ data: { claims?: { sub?: string; email?: string } } | null; error: unknown }>;
  };
};

/** Verify the session cookie locally. getUser() calls the Auth origin on every request. */
export async function verifySession(supabase: ClaimsClient) {
  const { url } = supabaseEnv();
  const keys = url ? await loadJwks(url) : [];
  const { data, error } = await supabase.auth.getClaims(undefined, keys.length ? { jwks: { keys } } : undefined);
  const id = data?.claims?.sub || "";
  if (error || !id) return null;
  const email = data?.claims?.email;
  return { id, email: typeof email === "string" ? email : undefined };
}

export async function createSupabaseServer() {
  const { url, key, configured } = supabaseEnv();
  if (!configured) {
    throw new Error("Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  const cookieStore = await cookies();
  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, options);
        });
      },
    },
  });
}

export function createSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const secret =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "";
  if (!url || !secret) {
    throw new Error(
      "Thiếu SUPABASE_SECRET_KEY. Vào Supabase → Project Settings → API Keys, copy Secret key, thêm biến này trên Vercel rồi Redeploy.",
    );
  }
  return createClient<Database>(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function createSupabaseProxy(request: NextRequest, response: NextResponse) {
  const { url, key } = supabaseEnv();
  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });
}
