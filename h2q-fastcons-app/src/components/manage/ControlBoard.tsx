"use client";

import { useEffect, useState } from "react";
import { DeskTabs } from "@/components/ui/DeskTabs";
import { getJson, invalidate } from "@/lib/api/cache";
import { LookupField } from "@/components/ui/LookupField";

type Project = { id: string; code: string; name: string; contract_role: string };
type Crew = { id: string; name: string; leader: string | null; phone: string | null };
type Job = { id: string; title: string; cost: number; status: string; project_code: string; crew_name: string; package_name: string; package_budget: number; task_subject: string; work_package_id: string | null };
type Pack = { id: string; code: string; name: string; budget: number; project_code: string };
type Task = { id: string; code: string; subject: string; project_code: string };
type Account = { id: string; full_name: string | null; email: string | null };
type Machine = { id: string; code: string; name: string; kind: string | null; status: string; project_code: string };
type Worker = { id: string; full_name: string; role_title: string | null; phone: string | null; photo_url: string | null; crew_name: string; kind?: string };

const ROLES = [
  ["tong_thau", "Tổng thầu"],
  ["thau_van_hanh", "Thầu vận hành chính"],
] as const;

function money(value: number) {
  return new Intl.NumberFormat("vi-VN").format(value || 0);
}

export function ControlBoard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [crews, setCrews] = useState<Crew[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [equipment, setEquipment] = useState<Machine[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [packages, setPackages] = useState<Pack[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [jobProject, setJobProject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(force = false) {
    const entry = await getJson("/api/registers/control", force);
    const body = entry.body as {
      message?: string;
      projects?: Project[];
      crews?: Crew[];
      jobs?: Job[];
      equipment?: Machine[];
      workers?: Worker[];
      packages?: Pack[];
      tasks?: Task[];
      accounts?: Account[];
    };
    if (!entry.ok) {
      setMessage(body.message || "Chưa có bảng điều hành. Chạy SQL mới trong Supabase.");
      return;
    }
    setProjects(body.projects || []);
    setCrews(body.crews || []);
    setJobs(body.jobs || []);
    setEquipment(body.equipment || []);
    setWorkers(body.workers || []);
    setPackages(body.packages || []);
    setTasks(body.tasks || []);
    setAccounts(body.accounts || []);
    setMessage("");
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function send(payload: Record<string, unknown>) {
    if (!window.confirm("Lưu thay đổi này?")) return false;
    setBusy(true);
    const response = await fetch("/api/registers/control", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không lưu được.");
      return false;
    }
    invalidate("/api/registers/control");
    await load(true);
    return true;
  }

  const costByProject = new Map<string, number>();
  const costByPackage = new Map<string, number>();
  for (const job of jobs) {
    costByProject.set(job.project_code, (costByProject.get(job.project_code) || 0) + Number(job.cost || 0));
    if (job.work_package_id) costByPackage.set(job.work_package_id, (costByPackage.get(job.work_package_id) || 0) + Number(job.cost || 0));
  }

  return (
    <div className="space-y-4">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      <p className="text-sm text-slate-700">Ba sổ riêng: hình thức nhận thầu, đội với việc được giao, máy và người. Quyền mở màn hình tích ở Người dùng. Giờ vào, giờ ra và tăng ca nằm ở Chấm công.</p>
      <DeskTabs tabs={["Hình thức nhận thầu", "Đội và việc", "Máy và người"]}>
      {[
      <section key="role" className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold text-slate-900">Công trình nhận thầu theo hình thức nào</h2>
        <p className="mt-1 text-sm text-slate-600">Chỉ là nhãn của hợp đồng. Không mở thêm màn hình và không đổi quyền đăng nhập.</p>
        <div className="mt-3 grid gap-2 lg:grid-cols-2">
          {projects.map((project) => (
            <label key={project.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
              <span className="min-w-0">
                <b className="block truncate">{project.code}</b>
                <span className="block truncate text-sm text-slate-600">{project.name}</span>
              </span>
              <select
                className="min-h-11 shrink-0 rounded-xl border border-slate-200 bg-white px-2 text-sm"
                value={project.contract_role || "tong_thau"}
                disabled={busy}
                onChange={(event) => {
                  const previous = project.contract_role || "tong_thau";
                  const next = event.target.value;
                  void send({ kind: "role", project_code: project.code, contract_role: next }).then((ok) => {
                    if (!ok) event.target.value = previous;
                  });
                }}
              >
                {ROLES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          ))}
        </div>
      </section>,

      <div key="jobs" className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <form className="rounded-xl bg-white p-4 ring-1 ring-slate-200" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const form = event.currentTarget;
          void send({ kind: "crew", name: data.get("name"), leader: data.get("leader"), phone: data.get("phone") }).then((ok) => { if (ok) form.reset(); });
        }}>
          <h2 className="font-semibold">Đội thi công</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <input name="name" required placeholder="Tên đội" className="field" />
            <input name="leader" placeholder="Đội trưởng" className="field" />
            <input name="phone" placeholder="Điện thoại" className="field" />
          </div>
          <button disabled={busy} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Thêm đội</button>
          <ul className="list-rows mt-3 space-y-1 text-sm text-slate-700">
            {crews.map((crew) => <li key={crew.id}>{crew.name}{crew.leader ? ` · ${crew.leader}` : ""}{crew.phone ? ` · ${crew.phone}` : ""}</li>)}
          </ul>
        </form>

        <form className="rounded-2xl bg-white p-4 ring-1 ring-slate-200" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const form = event.currentTarget;
          void send({ kind: "job", project_code: data.get("project_code"), crew_id: data.get("crew_id"), task_id: data.get("task_id"), work_package_id: data.get("work_package_id"), title: data.get("title"), cost: data.get("cost") }).then((ok) => { if (ok) { form.reset(); setJobProject(""); } });
        }}>
          <h2 className="font-semibold">Giao gói nhỏ cho đội</h2>
          <p className="mt-1 text-sm text-slate-600">Việc phải thuộc một hạng mục của công trình. Chi phí của đội đứng riêng, để so với ngân sách gói việc.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <select name="project_code" required className="field" onChange={(event) => setJobProject(event.target.value)}>
              <option value="">Công trình</option>
              {projects.map((project) => <option key={project.id} value={project.code}>{project.code}</option>)}
            </select>
            <select name="crew_id" required className="field">
              <option value="">Đội</option>
              {crews.map((crew) => <option key={crew.id} value={crew.id}>{crew.name}</option>)}
            </select>
            <select name="task_id" required className="field">
              <option value="">Hạng mục</option>
              {tasks.filter((task) => task.project_code === jobProject).map((task) => <option key={task.id} value={task.id}>{task.code} · {task.subject}</option>)}
            </select>
            <select name="work_package_id" className="field">
              <option value="">Gói việc</option>
              {packages.filter((item) => item.project_code === jobProject).map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
            </select>
            <input name="title" required placeholder="Việc giao, ví dụ đổ bê tông móng" className="field" />
            <input name="cost" type="number" min="0" step="1000" required placeholder="Chi phí giao cho đội" className="field" />
          </div>
          <button disabled={busy} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Giao việc</button>
        </form>
      </div>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Chi phí đã giao</h2>
        <div className="phone-table mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-slate-500"><tr><th className="py-2">Công trình</th><th>Hạng mục</th><th>Gói</th><th>Đội</th><th>Việc</th><th className="text-right">Chi phí đội</th><th className="text-right">Ngân sách gói</th><th>Tình trạng</th></tr></thead>
            <tbody className="list-rows">
              {jobs.map((job) => {
                const spent = job.work_package_id ? costByPackage.get(job.work_package_id) || 0 : job.cost;
                const over = job.package_budget > 0 && spent > job.package_budget;
                const done = job.status === "Done";
                return (
                <tr key={job.id} className="border-t border-slate-100">
                  <td className="py-2" data-label="Công trình">{job.project_code}</td>
                  <td data-label="Hạng mục">{job.task_subject || "—"}</td>
                  <td data-label="Gói">{job.package_name || "—"}</td>
                  <td data-label="Đội">{job.crew_name}</td>
                  <td data-label="Việc">{job.title}</td>
                  <td className={`text-right ${over ? "font-semibold text-[#9A3412]" : ""}`} data-label="Chi phí đội">{money(job.cost)}</td>
                  <td className="text-right" data-label="Ngân sách gói">{job.package_budget > 0 ? money(job.package_budget) : "—"}</td>
                  <td data-label="Tình trạng">
                    {done ? "Đã xong" : "Đang giao"}
                    {done ? null : <button type="button" className="btn btn-secondary ml-2" disabled={busy} onClick={() => void send({ kind: "job_status", id: job.id, status: "Done" })}>Xong</button>}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {[...costByProject.entries()].map(([code, total]) => (
            <span key={code} className="rounded-full bg-slate-100 px-3 py-1">{code}: {money(total)} đ</span>
          ))}
        </div>
      </section>
      </div>,

      <div key="people" className="grid gap-3 lg:grid-cols-2">
        <form className="rounded-xl bg-white p-4 ring-1 ring-slate-200" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const form = event.currentTarget;
          void send({ kind: "equipment", code: data.get("code"), name: data.get("name"), equipment_kind: data.get("equipment_kind"), project_code: data.get("project_code"), status: data.get("status") }).then((ok) => { if (ok) form.reset(); });
        }}>
          <h2 className="font-semibold">Thiết bị</h2>
          <p className="mt-1 text-sm text-slate-600">Đổi tình trạng và đưa máy ra công trình ở mục Kho, tab Thiết bị.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input name="code" required placeholder="Mã" className="field" />
            <input name="name" required placeholder="Tên máy" className="field" />
            <input name="equipment_kind" placeholder="Loại" className="field" />
            <select name="project_code" className="field">
              <option value="">Chưa gắn công trình</option>
              {projects.map((project) => <option key={project.id} value={project.code}>{project.code}</option>)}
            </select>
            <select name="status" className="field">
              <option>Sẵn sàng</option><option>Đang dùng</option><option>Bảo dưỡng</option><option>Hỏng</option>
            </select>
          </div>
          <button disabled={busy} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Thêm thiết bị</button>
          <ul className="list-rows mt-3 space-y-1 text-sm">
            {equipment.map((item) => <li key={item.id}>{item.code} · {item.name} · {item.status}{item.project_code ? ` · ${item.project_code}` : ""}</li>)}
          </ul>
        </form>

        <WorkerForm crews={crews} accounts={accounts} workers={workers} busy={busy} onSave={send} />
      </div>,
      ]}
      </DeskTabs>
    </div>
  );
}

function WorkerForm({ crews, accounts, workers, busy, onSave }: { crews: Crew[]; accounts: Account[]; workers: Worker[]; busy: boolean; onSave: (payload: Record<string, unknown>) => Promise<boolean | void> }) {
  const [photo, setPhoto] = useState("");
  const [accountId, setAccountId] = useState("");
  const [accountName, setAccountName] = useState("");
  return (
    <form className="rounded-2xl bg-white p-4 ring-1 ring-slate-200" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const form = event.currentTarget;
      void onSave({ kind: "worker", full_name: data.get("full_name"), role_title: data.get("role_title"), worker_kind: data.get("worker_kind"), phone: data.get("phone"), crew_id: data.get("crew_id"), profile_id: accountId, photo_url: photo }).then((ok) => {
        if (ok) { setPhoto(""); setAccountId(""); setAccountName(""); form.reset(); }
      });
    }}>
      <h2 className="font-semibold">Nhân sự hiện trường</h2>
      <p className="mt-1 text-sm text-slate-600">Mức lương, tăng ca và thưởng ghi ở Hồ sơ.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <input name="full_name" required placeholder="Họ tên" className="field" />
        <select name="worker_kind" className="field" defaultValue="nhan_cong">
          <option value="nhan_cong">Nhân công</option>
          <option value="ky_su">Kỹ sư</option>
        </select>
        <input name="role_title" placeholder="Việc làm, ví dụ thợ hàn" className="field" />
        <input name="phone" placeholder="Điện thoại" className="field" />
        <select name="crew_id" className="field">
          <option value="">Chưa vào đội</option>
          {crews.map((crew) => <option key={crew.id} value={crew.id}>{crew.name}</option>)}
        </select>
        <div className="sm:col-span-2">
          <LookupField
            label="Tài khoản đăng nhập"
            placeholder="Gõ tên tài khoản"
            text={accountName}
            options={accounts.map((account) => ({ id: account.id, label: account.full_name || account.email || "Không tên", hint: account.email || "" }))}
            onPick={(option) => { setAccountId(option.id); setAccountName(option.label); }}
          />
          <p className="mt-1 text-sm text-slate-500">Gắn tài khoản chỉ để nhận diện. Quyền mở màn hình tích ở Người dùng.</p>
        </div>
        <input type="file" accept="image/*" className="sm:col-span-2 text-sm" onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          const { compressImageFile } = await import("@/lib/media/compress");
          const slim = await compressImageFile(file);
          const data = new FormData();
          data.set("file", slim);
          const response = await fetch("/api/photos?folder=cong-nhan", { method: "POST", body: data });
          const body = await response.json();
          if (response.ok) setPhoto(body.file_url);
        }} />
      </div>
      {photo ? <img src={photo} alt="Ảnh nhân sự vừa chọn" className="mt-3 h-16 w-16 rounded-xl object-cover" /> : null}
      <button disabled={busy} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Thêm nhân sự</button>
      <p className="mt-2 text-sm text-slate-500">Ảnh được thu nhỏ trước khi lưu.</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {workers.map((worker) => (
          <div key={worker.id} className="rounded-xl bg-slate-50 p-2 text-sm">
            {worker.photo_url ? <img src={worker.photo_url} alt={worker.full_name} className="mb-2 h-20 w-full rounded-lg object-cover" /> : null}
            <b className="block">{worker.full_name}</b>
            <span className="text-slate-600">{worker.kind === "ky_su" ? "Kỹ sư" : "Nhân công"}{worker.role_title ? ` · ${worker.role_title}` : ""}{worker.crew_name ? ` · ${worker.crew_name}` : ""}</span>
          </div>
        ))}
      </div>
    </form>
  );
}
