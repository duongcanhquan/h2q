"use client";

import { FormEvent, useEffect, useState } from "react";
import { dutyLabel, type Duty } from "@/lib/construction/duties";

type Profile = {
  full_name: string;
  email: string;
  avatar_url: string;
  app_role: string;
  duties: Duty[];
};

export function AccountPanel() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetch("/api/account", { credentials: "include" })
        .then((response) => response.json())
        .then((body: Profile) => {
          setProfile(body);
          setName(body.full_name || "");
        })
        .catch(() => setError("Không tải được tài khoản."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || !window.confirm("Lưu thay đổi thông tin?")) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/account", {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ full_name: name, avatar_url: profile?.avatar_url || "" }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Không lưu được thông tin.");
      setProfile((currentProfile) => currentProfile ? { ...currentProfile, full_name: body.full_name } : currentProfile);
      setMessage("Đã lưu thông tin hiển thị.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được thông tin.");
    } finally {
      setSaving(false);
    }
  }

  async function onPhoto(file: File) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { compressImageFile } = await import("@/lib/media/compress");
      const slim = await compressImageFile(file);
      const data = new FormData();
      data.set("file", slim);
      const response = await fetch("/api/account/avatar", { method: "POST", credentials: "include", body: data });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Không lưu được ảnh.");
      setProfile((currentProfile) => currentProfile ? { ...currentProfile, avatar_url: body.avatar_url } : currentProfile);
      setMessage(body.pending ? "Ảnh đã nhận. Bấm Lưu thông tin để gắn vào hồ sơ." : "Đã lưu ảnh đại diện.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được ảnh.");
    } finally {
      setSaving(false);
    }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (next !== again) {
      setError("Mật khẩu mới nhập hai lần chưa trùng.");
      return;
    }
    if (!current.trim() || !next.trim() || !window.confirm("Đổi mật khẩu?")) return;
    setSaving(true);
    try {
      const response = await fetch("/api/account/password", {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ current_password: current, new_password: next }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Không đổi được mật khẩu.");
      setCurrent("");
      setNext("");
      setAgain("");
      setMessage("Đã đổi mật khẩu.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đổi được mật khẩu.");
    } finally {
      setSaving(false);
    }
  }

  const duties = profile?.app_role === "admin"
    ? "Admin, thấy toàn hệ thống"
    : (profile?.duties || []).map((duty) => dutyLabel(duty)).join(", ") || "Chưa được giao việc";

  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      {error ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{error}</p> : null}
      {message ? <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">{message}</p> : null}

      <form onSubmit={saveProfile} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold text-slate-950">Thông tin hiển thị</h2>
        <div className="mt-3 flex items-center gap-3">
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="" className="size-16 rounded-full object-cover ring-1 ring-slate-200" />
          ) : (
            <span className="flex size-16 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-500">Ảnh</span>
          )}
          <label className="text-sm font-medium text-slate-800">
            Ảnh đại diện
            <input
              type="file"
              accept="image/*"
              className="mt-1 block text-sm"
              disabled={saving}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void onPhoto(file);
              }}
            />
          </label>
        </div>
        <label className="mt-3 grid gap-1 text-sm text-slate-700">
          Họ tên hiển thị
          <input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} className="rounded-xl border border-slate-200 px-3 py-2" />
        </label>
        <p className="mt-2 text-sm text-slate-600">Email đăng nhập: {profile?.email || "…"}</p>
        <p className="mt-1 text-sm text-slate-600">Việc được giao: {duties}</p>
        <button disabled={saving} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Lưu thông tin</button>
      </form>

      <form onSubmit={savePassword} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold text-slate-950">Đổi mật khẩu</h2>
        <div className="mt-3 grid gap-2">
          <label className="grid gap-1 text-sm text-slate-700">
            Mật khẩu hiện tại
            <input type="password" required value={current} onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" className="rounded-xl border border-slate-200 px-3 py-2" />
          </label>
          <label className="grid gap-1 text-sm text-slate-700">
            Mật khẩu mới
            <input type="password" required minLength={6} value={next} onChange={(event) => setNext(event.target.value)} autoComplete="new-password" className="rounded-xl border border-slate-200 px-3 py-2" />
          </label>
          <label className="grid gap-1 text-sm text-slate-700">
            Nhập lại mật khẩu mới
            <input type="password" required minLength={6} value={again} onChange={(event) => setAgain(event.target.value)} autoComplete="new-password" className="rounded-xl border border-slate-200 px-3 py-2" />
          </label>
        </div>
        <button disabled={saving} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Đổi mật khẩu</button>
      </form>
    </div>
  );
}
