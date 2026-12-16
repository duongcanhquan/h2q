"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { DUTY_GROUPS, dutyLabel, type Duty } from "@/lib/construction/duties";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";

type Role = "engineer" | "approver" | "admin";

type Person = {
  id: string;
  email: string;
  full_name: string;
  app_role: Role;
  can_quote: boolean;
  duties: Duty[];
  assignments: { project_id: string; member_role: Role }[];
};

type Project = { id: string; code: string; name: string };

const fieldClass =
  "min-h-12 w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 text-base outline-none ring-amber-500 focus:border-amber-500 focus:ring-2";

function blankForm() {
  return { email: "", password: "", full_name: "", app_role: "engineer" as Role, duties: ["thi_cong"] as Duty[], assigned: {} as Record<string, Role | ""> };
}

export function UserAdmin() {
  const [people, setPeople] = useState<Person[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [me, setMe] = useState("");
  const [actor, setActor] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(blankForm());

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
  }

  useEffect(() => {
    const t = window.setTimeout(() => {
      reload()
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được danh sách."))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  function openCreate() {
    setEditing("new");
    setForm(blankForm());
    setError("");
  }

  function openEdit(person: Person) {
    if (actor !== "admin" && person.app_role === "admin") {
      setError("Nhân sự không sửa tài khoản admin.");
      return;
    }
    const assigned: Record<string, Role | ""> = {};
    for (const row of person.assignments) assigned[row.project_id] = row.member_role;
    setEditing(person.id);
    setForm({
      email: person.email,
      password: "",
      full_name: person.full_name,
      app_role: person.app_role,
      duties: person.app_role === "admin" ? DUTY_GROUPS.flatMap((group) => group.items.map((item) => item.id)) : person.duties || [],
      assigned,
    });
    setError("");
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (editing !== "new" && !window.confirm("Lưu thay đổi tài khoản này?")) return;
    setSaving(true);
    setError("");
    const assignments = Object.entries(form.assigned)
      .filter((entry): entry is [string, Role] => entry[1] === "engineer" || entry[1] === "approver" || entry[1] === "admin")
      .map(([project_id, member_role]) => ({ project_id, member_role }));
    const payload = {
      email: form.email.trim(),
      password: form.password,
      full_name: form.full_name.trim(),
      app_role: form.app_role === "admin" ? "admin" : "engineer",
      duties: form.app_role === "admin" ? DUTY_GROUPS.flatMap((group) => group.items.map((item) => item.id)) : form.duties,
      assignments,
    };
    try {
      const path = editing === "new" ? "/api/admin/users" : `/api/admin/users/${editing}`;
      const response = await fetch(path, {
        method: editing === "new" ? "POST" : "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new ApiError(data.message || "Không lưu được.", response.status);
      setEditing(null);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được.");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!editing || editing === "new") return;
    const person = people.find((row) => row.id === editing);
    if (!window.confirm(`Xóa tài khoản ${person?.email || ""}?`)) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/users/${editing}`, { method: "DELETE", credentials: "include" });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new ApiError(data.message || "Không xóa được.", response.status);
      setEditing(null);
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
      <p className="text-sm text-slate-600">
        Admin sửa được mọi tài khoản, kể cả tài khoản admin, và luôn mở đủ chức năng. Tài khoản thường chỉ làm đúng ô được tích và công trình được phân công.
      </p>
      <div className={`grid items-start gap-4 ${editing ? "xl:grid-cols-[minmax(18rem,0.7fr)_minmax(0,1.3fr)]" : ""}`}>
      <div className="space-y-3">
      <button
        type="button"
        onClick={openCreate}
        className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-slate-900 text-base font-semibold text-white"
      >
        Thêm người
      </button>

      <ul className={editing ? "list-rows space-y-2" : "list-rows grid gap-2 md:grid-cols-2 xl:grid-cols-3"}>
        {people.map((person) => (
          <li key={person.id}>
            <button
              type="button"
              onClick={() => openEdit(person)}
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left ring-1 ring-slate-200"
            >
              <span>
                <span className="block font-semibold text-slate-900">{person.full_name}</span>
                <span className="block text-sm text-slate-500">{person.email}</span>
              </span>
              <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                {person.app_role === "admin" ? "Giám đốc" : (person.duties || []).map((duty) => dutyLabel(duty)).join(", ") || "Chưa giao quyền"}
                {person.id === me ? " · bạn" : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
      </div>

      {editing ? (
        <form onSubmit={onSubmit} className="space-y-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <h3 className="text-lg font-semibold text-slate-900">{editing === "new" ? "Tài khoản mới" : "Sửa tài khoản"}</h3>
          <label className="block space-y-2">
            <span className="text-sm font-medium text-slate-700">Họ tên</span>
            <input className={fieldClass} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-medium text-slate-700">Email</span>
            <input className={fieldClass} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-medium text-slate-700">{editing === "new" ? "Mật khẩu" : "Mật khẩu mới"}</span>
            <input
              className={fieldClass}
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required={editing === "new"}
              placeholder={editing === "new" ? "Ít nhất 6 ký tự" : "Để trống nếu giữ mật khẩu cũ"}
            />
          </label>
          {actor === "admin" ? <label className="flex items-start gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white">
            <input
              type="checkbox"
              className="mt-1 size-4"
              checked={form.app_role === "admin"}
              onChange={(e) => {
                const admin = e.target.checked;
                setForm({
                  ...form,
                  app_role: admin ? "admin" : "engineer",
                  duties: admin ? DUTY_GROUPS.flatMap((group) => group.items.map((item) => item.id)) : form.duties,
                });
              }}
            />
            <span>Giám đốc. Thấy và kiểm soát mọi phần, kể cả kiểm toán và quỹ văn phòng. Bỏ ô này thì chỉ còn các chức năng được tích bên dưới.</span>
          </label> : null}
          <fieldset className="grid gap-3 lg:grid-cols-2">
            <legend className="text-sm font-medium text-slate-700 lg:col-span-2">Chức năng được làm</legend>
            {DUTY_GROUPS.map((group) => (
              <div key={group.group} className="space-y-2 rounded-2xl bg-slate-50 px-4 py-3">
                <p className="text-sm font-semibold text-slate-900">{group.group}</p>
                {group.items.map((item) => (
                  <label key={item.id} className="flex items-start gap-3 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      className="mt-1 size-4"
                      checked={form.app_role === "admin" || form.duties.includes(item.id)}
                      onChange={(e) => {
                        if (form.app_role === "admin") {
                          setError("Admin đang mở mọi chức năng. Bỏ ô Admin nếu muốn chọn từng chức năng.");
                          return;
                        }
                        setForm({
                          ...form,
                          duties: e.target.checked ? [...form.duties, item.id] : form.duties.filter((duty) => duty !== item.id),
                        });
                      }}
                    />
                    <span>
                      <span className="font-medium text-slate-900">{item.label}.</span> {item.detail}
                      <span className="mt-1 block">Mở được: {item.opens}</span>
                      <span className="block">Không làm: {item.closed}</span>
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-slate-700">Công trình được vào</legend>
            <p className="text-sm text-slate-500">Được vào và phụ trách hiện trường đều chỉ mở công trình đó. Phụ trách sổ còn xác nhận được giờ trên công trình đó. Chốt khối lượng vẫn cần ô Xác nhận số và phải được vào đúng công trình.</p>
            {projects.length === 0 ? <p className="text-sm text-slate-500">Chưa có công trình.</p> : null}
            {projects.map((project) => (
              <label key={project.id} className="flex items-center gap-3">
                <span className="min-w-0 flex-1 truncate text-sm text-slate-800">
                  {project.code} · {project.name}
                </span>
                <select
                  className="min-h-11 rounded-xl border border-slate-300 bg-slate-50 px-2 text-sm"
                  value={form.assigned[project.id] || ""}
                  onChange={(e) => setForm({ ...form, assigned: { ...form.assigned, [project.id]: e.target.value as Role | "" } })}
                >
                  <option value="">Không vào</option>
                  <option value="engineer">Được vào</option>
                  <option value="approver">Phụ trách hiện trường</option>
                  <option value="admin">Phụ trách sổ</option>
                </select>
              </label>
            ))}
          </fieldset>
          <button type="submit" disabled={saving} className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-amber-500 font-semibold text-slate-900 disabled:opacity-60">
            {saving ? "Đang lưu…" : "Lưu"}
          </button>
          {actor === "admin" && editing !== "new" && editing !== me ? (
            <button type="button" onClick={onDelete} disabled={saving} className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-red-50 font-semibold text-red-700 ring-1 ring-red-200 disabled:opacity-60">
              Xóa tài khoản
            </button>
          ) : null}
          <button type="button" onClick={() => setEditing(null)} className="flex min-h-12 w-full items-center justify-center rounded-2xl text-slate-600">
            Đóng
          </button>
        </form>
      ) : null}
      </div>
    </div>
  );
}
