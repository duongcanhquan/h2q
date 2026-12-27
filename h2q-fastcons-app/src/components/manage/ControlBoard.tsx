"use client";

import { useEffect, useState } from "react";
import { DeskTabs } from "@/components/ui/DeskTabs";
import { getJson, invalidate } from "@/lib/api/cache";
import { LookupField } from "@/components/ui/LookupField";
import { ChoiceButtons } from "@/components/ui/ChoiceButtons";
import { fileOpenHref } from "@/lib/storage/href";
import { askConfirm } from "@/components/ui/ConfirmHost";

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
  const [jobCrew, setJobCrew] = useState("");
  const [jobTask, setJobTask] = useState("");
  const [jobPackage, setJobPackage] = useState("");
  const [equipProject, setEquipProject] = useState("");
  const [equipStatus, setEquipStatus] = useState("Sẵn sàng");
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
    void load();
  }, []);

  async function send(payload: Record<string, unknown>) {
    if (!(await askConfirm("Lưu thay đổi này?"))) return false;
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
      <DeskTabs tabs={["Hình thức nhận thầu", "Đội và việc", "Máy và người"]}>
      {[
      <section key="role" className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="section-title">Công trình nhận thầu theo hình thức nào</h2>
        <div className="mt-3 grid gap-2 lg:grid-cols-2">
          {projects.map((project) => (
            <label key={project.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
              <span className="min-w-0">
                <b className="block truncate">{project.code}</b>
                <span className="block truncate text-sm text-slate-600">{project.name}</span>
              </span>
              <span className="grid shrink-0 grid-cols-1 gap-2">
                {ROLES.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    disabled={busy}
                    className={`btn min-h-12 ${(project.contract_role || "tong_thau") === value ? "btn-primary" : "btn-secondary"}`}
                    onClick={() => void send({ kind: "role", project_code: project.code, contract_role: value })}
                  >
                    {label}
                  </button>
                ))}
              </span>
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
          <h2 className="section-title">Đội thi công</h2>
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
          if (!jobProject || !jobCrew || !jobTask) {
            setMessage("Chọn công trình, đội và hạng mục.");
            return;
          }
          void send({ kind: "job", project_code: jobProject, crew_id: jobCrew, task_id: jobTask, work_package_id: jobPackage, title: data.get("title"), cost: data.get("cost") }).then((ok) => { if (ok) { form.reset(); setJobProject(""); setJobCrew(""); setJobTask(""); setJobPackage(""); } });
        }}>
          <h2 className="section-title">Giao gói nhỏ cho đội</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <ChoiceButtons label="Công trình" value={jobProject} required changeLabel="Đổi công trình" options={projects.map((project) => ({ id: project.code, label: project.name, hint: project.code }))} onChange={(code) => { setJobProject(code); setJobTask(""); setJobPackage(""); }} />
            <ChoiceButtons label="Đội" value={jobCrew} required changeLabel="Đổi đội" options={crews.map((crew) => ({ id: crew.id, label: crew.name }))} onChange={setJobCrew} />
            <ChoiceButtons label="Hạng mục" value={jobTask} required changeLabel="Đổi hạng mục" options={tasks.filter((task) => task.project_code === jobProject).map((task) => ({ id: task.id, label: task.subject, hint: task.code }))} onChange={setJobTask} />
            <ChoiceButtons label="Gói việc" value={jobPackage} empty="Không gắn gói" changeLabel="Đổi gói" options={packages.filter((item) => item.project_code === jobProject).map((item) => ({ id: item.id, label: item.name, hint: item.code }))} onChange={setJobPackage} />
            <input name="title" required placeholder="Việc giao, ví dụ đổ bê tông móng" className="field" />
            <input name="cost" type="number" min="0" step="1000" required placeholder="Chi phí giao cho đội" className="field" />
          </div>
          <button disabled={busy} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Giao việc</button>
        </form>
      </div>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="section-title">Chi phí đã giao</h2>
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
          void send({ kind: "equipment", code: data.get("code"), name: data.get("name"), equipment_kind: data.get("equipment_kind"), project_code: equipProject, status: equipStatus }).then((ok) => { if (ok) { form.reset(); setEquipProject(""); setEquipStatus("Sẵn sàng"); } });
        }}>
          <h2 className="section-title">Thiết bị</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input name="code" required placeholder="Mã" className="field" />
            <input name="name" required placeholder="Tên máy" className="field" />
            <input name="equipment_kind" placeholder="Loại" className="field" />
            <ChoiceButtons label="Công trình" value={equipProject} empty="Chưa gắn công trình" changeLabel="Đổi công trình" options={projects.map((project) => ({ id: project.code, label: project.name, hint: project.code }))} onChange={setEquipProject} />
            <div className="grid grid-cols-2 gap-2">
              {["Sẵn sàng", "Đang dùng", "Bảo dưỡng", "Hỏng"].map((status) => (
                <button key={status} type="button" className={`btn min-h-12 ${equipStatus === status ? "btn-primary" : "btn-secondary"}`} onClick={() => setEquipStatus(status)}>{status}</button>
              ))}
            </div>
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
  const [workerKind, setWorkerKind] = useState("nhan_cong");
  const [crewId, setCrewId] = useState("");
  return (
    <form className="rounded-2xl bg-white p-4 ring-1 ring-slate-200" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const form = event.currentTarget;
      void onSave({ kind: "worker", full_name: data.get("full_name"), role_title: data.get("role_title"), worker_kind: workerKind, phone: data.get("phone"), crew_id: crewId, profile_id: accountId, photo_url: photo }).then((ok) => {
        if (ok) { setPhoto(""); setAccountId(""); setAccountName(""); setWorkerKind("nhan_cong"); setCrewId(""); form.reset(); }
      });
    }}>
      <h2 className="section-title">Nhân sự hiện trường</h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <input name="full_name" required placeholder="Họ tên" className="field" />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={`btn min-h-12 ${workerKind === "nhan_cong" ? "btn-primary" : "btn-secondary"}`} onClick={() => setWorkerKind("nhan_cong")}>Nhân công</button>
          <button type="button" className={`btn min-h-12 ${workerKind === "ky_su" ? "btn-primary" : "btn-secondary"}`} onClick={() => setWorkerKind("ky_su")}>Kỹ sư</button>
        </div>
        <input name="role_title" placeholder="Việc làm, ví dụ thợ hàn" className="field" />
        <input name="phone" placeholder="Điện thoại" className="field" />
        <ChoiceButtons label="Đội" value={crewId} empty="Chưa vào đội" changeLabel="Đổi đội" options={crews.map((crew) => ({ id: crew.id, label: crew.name }))} onChange={setCrewId} />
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
      {photo ? <img src={fileOpenHref(photo) || photo} alt="Ảnh nhân sự vừa chọn" className="mt-3 h-16 w-16 rounded-xl object-cover" /> : null}
      <button disabled={busy} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Thêm nhân sự</button>
      <p className="mt-2 text-sm text-slate-500">Ảnh được thu nhỏ trước khi lưu.</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {workers.map((worker) => (
          <div key={worker.id} className="rounded-xl bg-slate-50 p-2 text-sm">
            {worker.photo_url ? <img src={fileOpenHref(worker.photo_url) || worker.photo_url} alt={worker.full_name} className="mb-2 h-20 w-full rounded-lg object-cover" /> : null}
            <b className="block">{worker.full_name}</b>
            <span className="text-slate-600">{worker.kind === "ky_su" ? "Kỹ sư" : "Nhân công"}{worker.role_title ? ` · ${worker.role_title}` : ""}{worker.crew_name ? ` · ${worker.crew_name}` : ""}</span>
          </div>
        ))}
      </div>
    </form>
  );
}
