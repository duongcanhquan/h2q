"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookMarked, Loader2 } from "lucide-react";
import { login } from "@/lib/api/client";
import { warm } from "@/lib/api/cache";
import { ApiError } from "@/lib/api/errors";
import { BrandSlogan } from "@/components/brand/BrandSlogan";
import { ErrorBanner } from "@/components/ui/ErrorBanner";

function loginError(err: unknown) {
  if (err instanceof ApiError && err.message.trim()) return err.message;
  return "Đăng nhập thất bại. Thử lại.";
}

function safeNext(raw: string | null) {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return "/overview";
  }
  return raw;
}

export function LoginForm() {
  const router = useRouter();
  const [usr, setUsr] = useState("");
  const [pwd, setPwd] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(usr.trim(), pwd);
      warm("/api/auth/session");
      warm("/api/admin/overview");
      warm("/api/projects?lite=1");
      const next = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("next");
      router.replace(safeNext(next));
    } catch (err) {
      setError(loginError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-lg flex-col justify-center px-4 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div className="mb-8 text-center">
        <img src="/h2q-logo-clear.webp" alt="H2Q Cons" className="mx-auto h-auto w-56 sm:w-64" />
        <BrandSlogan className="mt-1 text-balance text-xs font-semibold tracking-[0.08em] text-[#475569] uppercase sm:text-sm sm:tracking-[0.14em]" />
      </div>

      <form onSubmit={onSubmit} className="glass-card space-y-4 p-5">
        {error ? <ErrorBanner message={error} /> : null}

        <label className="block space-y-2">
          <span className="text-sm font-medium text-slate-700">Email</span>
          <input
            className="field"
            autoComplete="username"
            inputMode="email"
            value={usr}
            onChange={(e) => setUsr(e.target.value)}
            required
            placeholder="user@h2q.com.vn"
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium text-slate-700">Mật khẩu</span>
          <input
            type="password"
            className="field"
            autoComplete="current-password"
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            required
            placeholder="••••••••"
          />
        </label>

        <button type="submit" disabled={loading} className="btn btn-primary w-full min-h-14 text-base">
          {loading ? <Loader2 className="size-5 animate-spin" /> : null}
          {loading ? "Đang đăng nhập…" : "Đăng nhập"}
        </button>
      </form>

      <Link href="/rules" className="btn btn-ghost mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 text-base">
        <BookMarked className="size-5" />
        Đọc quy định nhà máy
      </Link>
    </div>
  );
}
