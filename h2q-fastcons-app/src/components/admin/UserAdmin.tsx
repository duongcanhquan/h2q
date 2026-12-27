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
  type StaffRow,
} from "@/lib/construction/user-admin";
import { ApiError } from "@/lib/api/errors";
import { getJson, invalidate, peek } from "@/lib/api/cache";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { askConfirm } from "@/components/ui/ConfirmHost";

type Project = { id: string; code: string; name: string };
type Tab = 0 | 1 | 2;

const TABS = ["Người dùng", "Thêm người", "Phân quyền"] as const;
const ALL_DUTIES = [...DUTY_IDS];
const fieldClass =
  "min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm outline-none ring-amber-500 focus:border-amber-500 focus:ring-2";

function blankForm() {
  return {
    email: "",
    password: "",
    full_name: "",
    phone: "",
    address: "",
    id_no: "",
    role_title: "",
    app_role: "engineer" as MemberRole,
    duties: ["thi_cong"] as Duty[],
    assigned: {} as Record<string, MemberRole | "">,
  };
}

function formFromPerson(person: StaffRow) {
  const assigned: Record<string, MemberRole | ""> = {};
  for (const row of person.assignments) assigned[row.project_id] = row.member_role;
  return {
    email: person.email,
    password: "",
    full_name: person.full_name,
    phone: person.phone,
    address: person.address,
    id_no: person.id_no,
    role_title: person.role_title,
    app_role: person.app_role,
    duties: person.app_role === "superadmin" ? ALL_DUTIES : person.duties || [],
    assigned,
  };
}

function dash(value: string) {
  return value || "—";
}

type UsersPack = {
  message?: string;
  staff?: StaffRow[];
  projects?: Project[];
  me?: string;
  actor?: string;
};

function cachedUsers() {
  const hit = peek("/api/admin/users");
  return hit && hit.status >= 200 && hit.status < 300 ? hit.body as UsersPack : null;
}

export function UserAdmin() {
  const cached = cachedUsers();
  const [people, setPeople] = useState<StaffRow[]>(cached?.staff || []);
  const [projects, setProjects] = useState<Project[]>(cached?.projects || []);
  const [me, setMe] = useState(cached?.me || "");
  const [actor, setActor] = useState(cached?.actor || "");
  const [loading, setLoading] = useState(!cached);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<Tab>(0);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [form, setForm] = useState(blankForm());

  const shown = useMemo(() => filterPeople(people, query), [people, query]);
  const loginPeople = useMemo(() => shown.filter((row) => row.has_login), [shown]);
  const person = people.find((row) => row.id === picked) || null;
  const lockedAdmin = Boolean(person && actor !== "superadmin" && person.app_role === "superadmin" && person.has_login);
  const lockedSelf = Boolean(person && actor !== "superadmin" && person.profile_id === me);

  async function reload(force = false) {
    const response = await getJson("/api/admin/users", force);
    const data = (response.body || {}) as UsersPack;
    if (!response.ok) throw new ApiError(data.message || "Không tải được danh sách.", response.status);
    setPeople(data.staff || []);
    setProjects(data.projects || []);
    setMe(data.me || "");
    setActor(data.actor || "");
    return data.staff || [];
  }

  useEffect(() => {
    const boot = window.setTimeout(() => {
      reload()
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được danh sách."))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(boot);
  }, []);

  function pickPerson(next: StaffRow, nextTab?: Tab) {
    setPicked(next.id);
    setForm(formFromPerson(next));
    setError("");
    setNotice("");
    if (nextTab != null) setTab(nextTab);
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
    if (!(await askConfirm(kind === "edit" ? "Lưu thay đổi người này?" : "Lưu người này?"))) return;
    setSaving(true);
    setError("");
    setNotice("");
    const payload = {
      email: form.email.trim(),
      password: form.password,
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      id_no: form.id_no.trim(),
      role_title: form.role_title.trim(),
      app_role: form.app_role === "superadmin" ? "superadmin" : form.app_role === "admin" ? "admin" : "engineer",
      duties: form.app_role === "superadmin" ? ALL_DUTIES : form.duties,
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
      invalidate("/api/admin/users");
      const staff = await reload(true);
      const saved = staff.find((row) => row.id === data.id) || staff.find((row) => row.full_name === payload.full_name);
      if (kind === "new") {
        setForm(blankForm());
        if (saved?.has_login) pickPerson(saved, 2);
        else if (saved) pickPerson(saved, 0);
        else setTab(0);
      } else if (saved) {
        setForm(formFromPerson(saved));
        setPicked(saved.id);
      }
      setNotice("Đã lưu.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được.");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!picked || !person?.has_login) return;
    if (!(await askConfirm(`Xóa tài khoản ${person.email || person.full_name}? Hồ sơ nhân sự vẫn giữ.`))) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/users/${picked}`, { method: "DELETE", credentials: "include" });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new ApiError(data.message || "Không xóa được.", response.status);
      setPicked(null);
      setForm(blankForm());
      invalidate("/api/admin/users");
      await reload(true);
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

  const identityFields = (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="block space-y-1">
        <span className="field-label">Họ tên</span>
        <input className={fieldClass} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
      </label>
      <label className="block space-y-1">
        <span className="field-label">Vị trí</span>
        <input className={fieldClass} value={form.role_title} onChange={(e) => setForm({ ...form, role_title: e.target.value })} />
      </label>
      <label className="block space-y-1">
        <span className="field-label">Điện thoại</span>
        <input className={fieldClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      </label>
      <label className="block space-y-1">
        <span className="field-label">CCCD</span>
        <input className={fieldClass} value={form.id_no} onChange={(e) => setForm({ ...form, id_no: e.target.value })} />
      </label>
      <label className="block space-y-1 sm:col-span-2">
        <span className="field-label">Địa chỉ</span>
        <input className={fieldClass} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
      </label>
    </div>
  );

  return (
    <div className="space-y-3">
      {error ? <ErrorBanner message={error} /> : null}
      {notice ? <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">{notice}</p> : null}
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
              if (at === 1) {
                setForm(blankForm());
                setPicked(null);
              }
              if (at !== 1 && picked) {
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
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-[12rem] flex-1 space-y-1">
              <span className="field-label">Tìm người</span>
              <input className={fieldClass} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tên, email, điện thoại, CCCD, vị trí" />
            </label>
            <p className="pb-2 text-sm text-slate-600">{shown.length} người</p>
          </div>
          <div className={`grid items-start gap-3 ${person ? "xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]" : ""}`}>
            <div className="phone-table overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Tên</th>
                    <th className="px-3 py-2 font-semibold">Email</th>
                    <th className="px-3 py-2 font-semibold">Điện thoại</th>
                    <th className="px-3 py-2 font-semibold">Địa chỉ</th>
                    <th className="px-3 py-2 font-semibold">CCCD</th>
                    <th className="px-3 py-2 font-semibold">Vị trí</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((row) => (
                    <tr key={row.id} className={`cursor-pointer border-t border-slate-100 ${picked === row.id ? "bg-amber-50" : ""}`} onClick={() => pickPerson(row)}>
                      <td className="px-3 py-2 font-medium text-slate-900" data-label="Tên">
                        {row.full_name}
                        {row.profile_id === me ? " · bạn" : ""}
                        {row.has_login ? "" : " · chưa đăng nhập"}
                      </td>
                      <td className="px-3 py-2" data-label="Email">{dash(row.email)}</td>
                      <td className="px-3 py-2" data-label="Điện thoại">{dash(row.phone)}</td>
                      <td className="px-3 py-2" data-label="Địa chỉ">{dash(row.address)}</td>
                      <td className="px-3 py-2" data-label="CCCD">{dash(row.id_no)}</td>
                      <td className="px-3 py-2" data-label="Vị trí">{dash(row.role_title)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {person ? (
              <form
                onSubmit={(event: FormEvent) => {
                  event.preventDefault();
                  void savePerson("edit");
                }}
                className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200"
              >
                <h3 className="font-semibold text-slate-900">{person.full_name}</h3>
                {lockedAdmin || lockedSelf ? (
                  <p className="text-sm text-slate-600">{lockedAdmin ? "Nhân sự không sửa tài khoản superadmin." : "Nhân sự không tự sửa hồ sơ của chính mình."}</p>
                ) : (
                  <>
                    {identityFields}
                    <label className="block space-y-1">
                      <span className="field-label">Email đăng nhập</span>
                      <input className={fieldClass} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Để trống nếu chưa cần vào app" />
                    </label>
                    <label className="block space-y-1">
                      <span className="field-label">{person.has_login ? "Mật khẩu mới" : "Mật khẩu nếu tạo đăng nhập"}</span>
                      <input className={fieldClass} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={person.has_login ? "Để trống nếu giữ mật khẩu cũ" : "Ít nhất 6 ký tự"} />
                    </label>
                    <button type="submit" disabled={saving} className="flex min-h-11 w-full items-center justify-center rounded-xl bg-amber-500 text-sm font-semibold text-slate-900 disabled:opacity-60">
                      {saving ? "Đang lưu…" : "Lưu"}
                    </button>
                    {person.has_login ? (
                      <button type="button" onClick={() => pickPerson(person, 2)} className="flex min-h-11 w-full items-center justify-center rounded-xl text-sm font-semibold text-slate-700 ring-1 ring-slate-200">
                        Phân quyền
                      </button>
                    ) : null}
                  </>
                )}
              </form>
            ) : null}
          </div>
        </section>
      ) : null}

      {tab === 1 ? (
        <form
          role="tabpanel"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void savePerson("new");
          }}
          className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200"
        >
          <h3 className="section-title">Thêm người</h3>
          {identityFields}
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="field-label">Email đăng nhập</span>
              <input className={fieldClass} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </label>
            <label className="block space-y-1">
              <span className="field-label">Mật khẩu</span>
              <input className={fieldClass} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Ít nhất 6 ký tự nếu có email" />
            </label>
          </div>
          <button type="submit" disabled={saving} className="flex min-h-11 w-full items-center justify-center rounded-xl bg-amber-500 text-sm font-semibold text-slate-900 disabled:opacity-60">
            {saving ? "Đang lưu…" : "Lưu người"}
          </button>
        </form>
      ) : null}

      {tab === 2 ? (
        <section role="tabpanel" className="grid items-start gap-3 xl:grid-cols-[minmax(14rem,0.7fr)_minmax(0,1.3fr)]">
          <div className="space-y-2">
            <input className={fieldClass} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm người có tài khoản" />
            <ul className="max-h-[28rem] space-y-1 overflow-y-auto">
              {loginPeople.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => pickPerson(row)}
                    className={`flex min-h-11 w-full flex-col rounded-xl px-3 py-2 text-left text-sm ring-1 ${picked === row.id ? "bg-amber-50 ring-amber-400" : "ring-slate-200"}`}
                  >
                    <span className="font-semibold text-slate-900">{row.full_name}</span>
                    <span className="text-xs text-slate-500">{row.email || dutySummary(row.app_role, row.duties || [])}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {!person || !person.has_login ? (
            <p className="text-sm text-slate-500">Chọn người đã có tài khoản để đổi quyền.</p>
          ) : lockedAdmin || lockedSelf ? (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
              {lockedAdmin ? "Nhân sự không sửa tài khoản superadmin." : "Nhân sự không tự sửa quyền của chính mình."}
            </p>
          ) : (
            <form
              onSubmit={(event: FormEvent) => {
                event.preventDefault();
                void savePerson("edit");
              }}
              className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200"
            >
              <h3 className="section-title">Quyền của {person.full_name}</h3>
              <p className="text-sm text-slate-500">{person.email || "Chưa có email"} · {person.role_title || "Chưa ghi vị trí"}</p>
              {actor === "superadmin" ? (
                <section className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                  <h3 className="text-sm font-semibold text-slate-950">Hệ thống</h3>
                  <label className="mt-2 flex min-h-11 items-start gap-2 rounded-xl bg-slate-900 px-3 py-2 text-sm text-white">
                    <input
                      type="checkbox"
                      className="mt-1 size-4"
                      checked={form.app_role === "superadmin"}
                      onChange={(e) => {
                        const admin = e.target.checked;
                        setForm({ ...form, app_role: admin ? "superadmin" : "engineer", duties: admin ? ALL_DUTIES : form.duties });
                      }}
                    />
                    <span>
                      <span className="block font-medium">Superadmin</span>
                      <span className="block text-xs text-slate-200">Toàn hệ thống. Tạo admin, sửa cài đặt lương, mở khóa kỳ.</span>
                    </span>
                  </label>
                </section>
              ) : null}
              <div className="grid gap-3 xl:grid-cols-2">
                {DUTY_GROUPS.map((group) => (
                  <section key={group.group} className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                    <h3 className="text-sm font-semibold text-slate-950">{group.group}</h3>
                    <div className="mt-2 grid gap-2">
                      {group.items.map((item) => (
                        <label key={item.id} className="flex min-h-11 items-start gap-2 rounded-xl bg-white px-3 py-2 text-sm text-slate-800 ring-1 ring-slate-200">
                          <input
                            type="checkbox"
                            className="mt-1 size-4"
                            checked={form.app_role === "superadmin" || form.duties.includes(item.id)}
                            onChange={(e) => {
                              if (form.app_role === "superadmin") {
                                setError("Bỏ ô Superadmin nếu muốn chọn từng chức năng.");
                                return;
                              }
                              setForm({ ...form, duties: toggleDuty(form.duties, item.id, e.target.checked) });
                            }}
                          />
                          <span>
                            <span className="block font-medium text-slate-950">{item.label}</span>
                            <span className="block text-xs text-slate-600">{item.detail}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
              <div className="phone-table overflow-x-auto rounded-xl ring-1 ring-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Công trình</th>
                      <th className="px-3 py-2">Được vào</th>
                      <th className="px-3 py-2">Hiện trường</th>
                      <th className="px-3 py-2">Sổ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projects.map((project) => {
                      const checks = projectChecks(form.assigned[project.id] || "");
                      return (
                        <tr key={project.id} className="border-t border-slate-100">
                          <td className="px-3 py-2" data-label="Công trình">{project.code} · {project.name}</td>
                          <td className="px-3 py-2" data-label="Được vào">
                            <input type="checkbox" className="size-5 min-h-11 min-w-11" checked={checks.enter} onChange={(e) => setProjectCheck(project.id, "enter", e.target.checked)} />
                          </td>
                          <td className="px-3 py-2" data-label="Hiện trường">
                            <input type="checkbox" className="size-5 min-h-11 min-w-11" checked={checks.field} onChange={(e) => setProjectCheck(project.id, "field", e.target.checked)} />
                          </td>
                          <td className="px-3 py-2" data-label="Sổ">
                            <input type="checkbox" className="size-5 min-h-11 min-w-11" checked={checks.books} onChange={(e) => setProjectCheck(project.id, "books", e.target.checked)} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <button type="submit" disabled={saving} className="flex min-h-11 w-full items-center justify-center rounded-xl bg-amber-500 text-sm font-semibold text-slate-900 disabled:opacity-60">
                {saving ? "Đang lưu…" : "Lưu"}
              </button>
              {actor === "superadmin" && person.profile_id !== me ? (
                <button type="button" onClick={onDelete} disabled={saving} className="flex min-h-11 w-full items-center justify-center rounded-xl bg-red-50 text-sm font-semibold text-red-700 ring-1 ring-red-200 disabled:opacity-60">
                  Xóa tài khoản
                </button>
              ) : null}
            </form>
          )}
        </section>
      ) : null}
    </div>
  );
}
