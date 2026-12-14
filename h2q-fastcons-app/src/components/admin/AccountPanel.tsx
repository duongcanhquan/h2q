"use client";

import { FormEvent, useEffect, useState } from "react";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson } from "@/lib/api/cache";

export function AccountPanel() {
  const [role, setRole] = useState<{ code: string; name: string } | null>(null);
  const [perms, setPerms] = useState<string[]>([]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getJson("/api/auth/session", true).then((res) => {
      const body = (res.body || {}) as {
        full_name?: string;
        user?: string;
        role?: { code: string; name: string } | null;
        permissions?: string[];
        app_role?: string;
      };
      setFullName(body.full_name || "");
      setEmail(body.user || "");
      setRole(body.role || (body.app_role ? { code: body.app_role, name: body.app_role } : null));
      setPerms(body.permissions || []);
    });
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/account/password", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current_password: current, new_password: next }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new Error(data.message || "Không đổi được mật khẩu.");
      setCurrent("");
      setNext("");
      setMessage("Đã đổi mật khẩu.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đổi được mật khẩu.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid max-w-xl gap-4">
      {error ? <ErrorBanner message={error} /> : null}
      {message ? <p className="border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p> : null}
      <div className="border border-[#e2e8f0] bg-white p-4">
        <p className="font-semibold text-[#141b24]">{fullName || email}</p>
        <p className="text-sm text-slate-600">{email}</p>
        <p className="mt-2 text-sm">
          Vai trò: <strong>{role?.name || "—"}</strong> {role?.code ? `(${role.code})` : ""}
        </p>
        <p className="mt-1 text-xs text-slate-500">{perms.includes("*") ? "Toàn quyền admin" : `${perms.length} quyền`}</p>
      </div>
      <form onSubmit={onSubmit} className="grid gap-3 border border-[#e2e8f0] bg-white p-4">
        <h3 className="font-semibold">Đổi mật khẩu</h3>
        <label className="grid gap-1 text-sm">
          Mật khẩu hiện tại
          <input className="min-h-11 border border-stone-300 px-3" type="password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">
          Mật khẩu mới
          <input className="min-h-11 border border-stone-300 px-3" type="password" required minLength={6} value={next} onChange={(e) => setNext(e.target.value)} />
        </label>
        <button type="submit" disabled={saving} className="min-h-11 bg-stone-900 font-medium text-white disabled:opacity-60">
          {saving ? "Đang lưu…" : "Đổi mật khẩu"}
        </button>
      </form>
    </div>
  );
}
