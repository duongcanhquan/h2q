"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { DUTY_GROUPS, DUTY_IDS, type Duty } from "@/lib/construction/duties";
import {
  assignmentsFromAssigned,
  dutySummary,
  filterPeople,
  projectChecks,
  roleFromProjectChecks,
  toggleDuty,
  type MemberRole,
} from "@/lib/construction/user-admin";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";

type Person = {
  id: string;
  email: string;
  full_name: string;
  app_role: MemberRole;
  can_quote: boolean;
  duties: Duty[];
  assignments: { project_id: string; member_role: MemberRole }[];
};

type Project = { id: string; code: string; name: string };

type Tab = 0 | 1 | 2;

const TABS = ["Người dùng", "Thêm người", "Phân quyền"] as const;

const fieldClass =
  "min-h-12 w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 text-base outline-none ring-amber-500 focus:border-amber-500 focus:ring-2";

const ALL_DUTIES = [...DUTY_IDS];

function blankForm() {
  return {
    email: "",
    password: "",
    full_name: "",
    app_role: "engineer" as MemberRole,
    duties: ["thi_cong"] as Duty[],
    assigned: {} as Record<string, MemberRole | "">,
  };
}

function formFromPerson(person: Person) {
  const assigned: Record<string, MemberRole | ""> = {};
  for (const row of person.assignments) assigned[row.project_id] = row.member_role;
  return {
    email: person.email,
    password: "",
    full_name: person.full_name,
    app_role: person.app_role,
    duties: person.app_role === "admin" ? ALL_DUTIES : person.duties || [],
    assigned,
  };
}

export function UserAdmin() {
  const [people, setPeople] = useState<Person[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [me, setMe] = useState("");
  const [actor, setActor] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>(0);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [form, setForm] = useState(blankForm());

  const shown = useMemo(() => filterPeople(people, query), [people, query]);
  const person = people.find((row) => row.id === picked) || null;
  const lockedAdmin = Boolean(person && actor !== "admin" && person.app_role === "admin");
  const lockedSelf = Boolean(person && actor !== "admin" && person.id === me);

  async function reload() {
    const response = await fetch("/api/admin/users", { credentials: "include" });
    const data = (await response.json().catch(() => ({}))) as {
      message?: string;
      users?: Person[];
      projects?: Project[];
      me?: string;
      actor?: string;
    };
    if (!response.ok) throw new ApiError(data.message || "Không tải được danh sách.", response.status);
    setPeople(data.users || []);
    setProjects(data.projects || []);
    setMe(data.me || "");
    setActor(data.actor || "");
    return data.users || [];
  }

  useEffect(() => {
    const t = window.setTimeout(() => {
      reload()
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được danh sách."))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  function openRights(next: Person) {
    setPicked(next.id);
    setForm(formFromPerson(next));
    setError("");
    setTab(2);
  }

  function pickPerson(next: Person) {
    setPicked(next.id);
    setForm(formFromPerson(next));
    setError("");
  }

  function setProjectCheck(projectId: string, key: "enter" | "field" | "books", on: boolean) {
    const current = projectChecks(form.assigned[projectId] || "");
    const next = { ...current, [key]: on };
    if (key === "enter" && !on) {
      next.field = false;
      next.books = false;
    }
    if ((key === "field" || key === "books") && on) next.enter = true;
    if (key === "field" && on) next.books = false;
    if (key === "books" && on) next.field = false;
    setForm({ ...form, assigned: { ...form.assigned, [projectId]: roleFromProjectChecks(next) } });
  }

  async function savePerson(kind: "new" | "edit") {
    if (kind === "edit" && !window.confirm("Lưu thay đổi tài khoản này?")) return;
    setSaving(true);
    setError("");
    const payload = {
      email: form.email.trim(),
      password: form.password,
      full_name: form.full_name.trim(),
      app_role: form.app_role === "admin" ? "admin" : "engineer",
      duties: form.app_role === "admin" ? ALL_DUTIES : form.duties,
      assignments: kind === "new" ? [] : assignmentsFromAssigned(form.assigned),
    };
    try {
      const path = kind === "new" ? "/api/admin/users" : `/api/admin/users/${picked}`;
      const response = await fetch(path, {
        method: kind === "new" ? "POST" : "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string; id?: string };
      if (!response.ok) throw new ApiError(data.message || "Không lưu được.", response.status);
      const users = await reload();
      if (kind === "new") {
        const created = users.find((row) => row.id === data.id) || users.find((row) => row.email === payload.email.toLowerCase());
        setForm(blankForm());
        if (created) openRights(created);
        else setTab(0);
      } else if (picked) {
        const saved = users.find((row) => row.id === picked);
        if (saved) setForm(formFromPerson(saved));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được.");
    } finally {
      setSaving(false);
    }
  }

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    await savePerson("new");
  }

  async function onSaveRights(event: FormEvent) {
    event.preventDefault();
    if (!picked) return;
    await savePerson("edit");
  }

  async function onDelete() {
    if (!picked) return;
    if (!window.confirm(`Xóa tài khoản ${person?.email || ""}?`)) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/users/${picked}`, { method: "DELETE", credentials: "include" });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new ApiError(data.message || "Không xóa được.", response.status);
      setPicked(null);
      setForm(blankForm());
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không xóa được.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-sm text-slate-600">
        <Loader2 className="size-4 animate-spin" /> Đang tải người dùng…
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <div role="tablist" className="desk-tabs">
        {TABS.map((label, at) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={tab === at}
            className={tab === at ? "is-on" : ""}
            onClick={() => {
              setTab(at as Tab);
              setError("");
              if (at === 1) setForm(blankForm());
              if (at === 2 && picked) {
                const current = people.find((row) => row.id === picked);
                if (current) setForm(formFromPerson(current));
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 0 ? (
        <section role="tabpanel" className="space-y-3">
          <label className="block space-y-2">
            <span className="text-sm font-medium text-slate-700">Tìm người</span>
            <input
              className={fieldClass}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tên hoặc email"
            />
          </label>
          <p className="text-sm text-slate-600">{shown.length} người</p>
          {shown.length === 0 ? <p className="text-sm text-slate-500">Không thấy người khớp.</p> : null}
          <ul className="list-rows space-y-2">
            {shown.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => openRights(row)}
                  className="flex min-h-14 w-full flex-col gap-1 rounded-2xl px-4 py-3 text-left ring-1 ring-slate-200"
                >
                  <span className="font-semibold text-slate-900">
                    {row.full_name}
                    {row.id === me ? " · bạn" : ""}
                  </span>
                  <span className="text-sm text-slate-500">{row.email}</span>
                  <span className="text-sm text-slate-700">{dutySummary(row.app_role, row.duties || [])}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {tab === 1 ? (
        <form role="tabpanel" onSubmit={onCreate} className="space-y-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <h3 className="text-lg font-semibold text-slate-900">Tài khoản mới</h3>
          <p className="text-sm text-slate-600">Điền họ tên, email và mật khẩu. Lưu xong sẽ sang Phân quyền để tích việc và công trình.</p>
          <label className="block space-y-2">
            <span className="text-sm font-medium text-slate-700">Họ tên</span>
            <input className={fieldClass} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-medium text-slate-700">Email</span>
            <input className={fieldClass} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-medium text-slate-700">Mật khẩu</span>
            <input
              className={fieldClass}
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
              placeholder="Ít nhất 6 ký tự"
            />
          </label>
          <button type="submit" disabled={saving} className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-amber-500 font-semibold text-slate-900 disabled:opacity-60">
            {saving ? "Đang lưu…" : "Tạo tài khoản"}
          </button>
        </form>
      ) : null}

      {tab === 2 ? (
        <section role="tabpanel" className="space-y-4">
          <label className="block space-y-2">
            <span className="text-sm font-medium text-slate-700">Chọn người để sửa</span>
            <input
              className={fieldClass}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tên hoặc email"
            />
          </label>
          <ul className="list-rows max-h-64 space-y-2 overflow-y-auto">
            {shown.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => pickPerson(row)}
                  className={`flex min-h-12 w-full flex-col gap-1 rounded-2xl px-4 py-3 text-left ring-1 ${picked === row.id ? "bg-amber-50 ring-amber-400" : "ring-slate-200"}`}
                >
                  <span className="font-semibold text-slate-900">{row.full_name}</span>
                  <span className="text-sm text-slate-500">{row.email}</span>
                  <span className="text-sm text-slate-700">{dutySummary(row.app_role, row.duties || [])}</span>
                </button>
              </li>
            ))}
          </ul>

          {!person ? <p className="text-sm text-slate-500">Chọn một người trong danh sách để đổi quyền hoặc sửa tài khoản.</p> : null}

          {person && (lockedAdmin || lockedSelf) ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
              {lockedAdmin ? "Nhân sự không sửa tài khoản giám đốc." : "Nhân sự không tự sửa quyền của chính mình."}
            </p>
          ) : null}

          {person && !lockedAdmin && !lockedSelf ? (
            <form onSubmit={onSaveRights} className="space-y-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <h3 className="text-lg font-semibold text-slate-900">Sửa {person.full_name}</h3>
              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Họ tên</span>
                <input className={fieldClass} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Email</span>
                <input className={fieldClass} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-medium text-slate-700">Mật khẩu mới</span>
                <input
                  className={fieldClass}
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Để trống nếu giữ mật khẩu cũ"
                />
              </label>
              {actor === "admin" ? (
                <label className="flex min-h-12 items-start gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white">
                  <input
                    type="checkbox"
                    className="mt-1 size-5"
                    checked={form.app_role === "admin"}
                    onChange={(e) => {
                      const admin = e.target.checked;
                      setForm({
                        ...form,
                        app_role: admin ? "admin" : "engineer",
                        duties: admin ? ALL_DUTIES : form.duties,
                      });
                    }}
                  />
                  <span>Giám đốc. Thấy và kiểm soát mọi phần. Bỏ ô này thì chỉ còn các chức năng được tích bên dưới.</span>
                </label>
              ) : null}
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium text-slate-700">Chức năng được làm</legend>
                {DUTY_GROUPS.map((group) => (
                  <div key={group.group} className="space-y-2 rounded-2xl bg-slate-50 px-4 py-3">
                    <p className="text-sm font-semibold text-slate-900">{group.group}</p>
                    {group.items.map((item) => (
                      <label key={item.id} className="flex min-h-12 items-start gap-3 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          className="mt-1 size-5"
                          checked={form.app_role === "admin" || form.duties.includes(item.id)}
                          onChange={(e) => {
                            if (form.app_role === "admin") {
                              setError("Giám đốc đang mở mọi chức năng. Bỏ ô Giám đốc nếu muốn chọn từng chức năng.");
                              return;
                            }
                            setForm({ ...form, duties: toggleDuty(form.duties, item.id, e.target.checked) });
                          }}
                        />
                        <span>
                          <span className="font-medium text-slate-900">{item.label}</span>
                          <span className="mt-0.5 block text-slate-600">{item.detail}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                ))}
              </fieldset>
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium text-slate-700">Công trình được vào</legend>
                {projects.length === 0 ? <p className="text-sm text-slate-500">Chưa có công trình.</p> : null}
                {projects.map((project) => {
                  const checks = projectChecks(form.assigned[project.id] || "");
                  return (
                    <div key={project.id} className="space-y-2 rounded-2xl bg-slate-50 px-4 py-3">
                      <p className="text-sm font-semibold text-slate-900">
                        {project.code} · {project.name}
                      </p>
                      <label className="flex min-h-11 items-center gap-3 text-sm text-slate-700">
                        <input type="checkbox" className="size-5" checked={checks.enter} onChange={(e) => setProjectCheck(project.id, "enter", e.target.checked)} />
                        Được vào
                      </label>
                      <label className="flex min-h-11 items-center gap-3 text-sm text-slate-700">
                        <input type="checkbox" className="size-5" checked={checks.field} onChange={(e) => setProjectCheck(project.id, "field", e.target.checked)} />
                        Phụ trách hiện trường
                      </label>
                      <label className="flex min-h-11 items-center gap-3 text-sm text-slate-700">
                        <input type="checkbox" className="size-5" checked={checks.books} onChange={(e) => setProjectCheck(project.id, "books", e.target.checked)} />
                        Phụ trách sổ
                      </label>
                    </div>
                  );
                })}
              </fieldset>
              <button type="submit" disabled={saving} className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-amber-500 font-semibold text-slate-900 disabled:opacity-60">
                {saving ? "Đang lưu…" : "Lưu"}
              </button>
              {actor === "admin" && picked !== me ? (
                <button type="button" onClick={onDelete} disabled={saving} className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-red-50 font-semibold text-red-700 ring-1 ring-red-200 disabled:opacity-60">
                  Xóa tài khoản
                </button>
              ) : null}
            </form>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
