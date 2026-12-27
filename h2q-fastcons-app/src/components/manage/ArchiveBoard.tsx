"use client";

import { useEffect, useState } from "react";
import { PhotoReview } from "@/components/media/PhotoReview";
import { MediaStrip } from "@/components/media/MediaStrip";
import { DeskTabs } from "@/components/ui/DeskTabs";
import { getJson, invalidate } from "@/lib/api/cache";
import { DOCUMENT_ACCEPT, isImageName, isVideoName } from "@/lib/media/kinds";
import { fileOpenHref } from "@/lib/storage/href";
import { prepareDocumentFile } from "@/lib/media/compress";
import { ChoiceButtons } from "@/components/ui/ChoiceButtons";
import { askConfirm } from "@/components/ui/ConfirmHost";

type Project = { code: string; name: string };
type Task = { id: string; code: string | null; subject: string };
type Doc = { id: string; kind: string; title: string; file_url: string; note: string | null; taken_on: string; task_id: string | null };
type Person = { id: string; full_name: string };
type Material = { id: string; name: string };
type Machine = { id: string; code: string; name: string };

const KINDS = [
  ["tien_do", "Tiến độ hạng mục"],
  ["cong_trinh", "Ảnh công trình"],
  ["vat_lieu", "Ảnh vật liệu"],
  ["cong_nhan", "Ảnh công nhân"],
  ["hoa_don", "Hóa đơn"],
  ["tep", "Tệp khác"],
];

export function ArchiveBoard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [project, setProject] = useState("");
  const [taskId, setTaskId] = useState("");
  const [rows, setRows] = useState<Doc[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [workerId, setWorkerId] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [equipmentId, setEquipmentId] = useState("");
  const [kind, setKind] = useState("tien_do");

  useEffect(() => {
    let cancelled = false;
    let idleId: number | null = null;
    let fallbackId: number | null = null;

    void getJson("/api/projects?all=1&lite=1").then((entry) => {
      if (cancelled) return;
      const body = entry.body as { projects?: { name: string; project_name: string }[] };
      const rows = body.projects || [];
      setProjects(rows.map((row) => ({ code: row.name, name: row.project_name })));
    });

    const loadExtras = () => {
      if (cancelled) return;
      void getJson("/api/registers/control").then((entry) => {
        if (cancelled) return;
        const body = entry.body as { workers?: Person[]; equipment?: Machine[] };
        setPeople(body.workers || []);
        setMachines(body.equipment || []);
      });
      void getJson("/api/registers/supply").then((entry) => {
        if (cancelled) return;
        const body = entry.body as { prices?: Material[] };
        setMaterials(body.prices || []);
      });
    };

    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(loadExtras);
    } else {
      fallbackId = window.setTimeout(loadExtras, 500);
    }

    return () => {
      cancelled = true;
      if (idleId != null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (fallbackId != null) window.clearTimeout(fallbackId);
    };
  }, []);

  useEffect(() => {
    if (!project) return;
    void getJson(`/api/projects/${encodeURIComponent(project)}/wbs`).then((entry) => {
      const body = entry.body as { tasks?: { name: string; code: string | null; subject: string }[] };
      const rows = body.tasks || [];
      setTasks(rows.map((task) => ({ id: task.name, code: task.code, subject: task.subject })));
    });
    void getJson(`/api/documents?project=${encodeURIComponent(project)}`).then((entry) => {
      const body = entry.body as { message?: string; rows?: Doc[] };
      if (!entry.ok) setMessage(body.message || "Chưa có sổ hồ sơ. Chạy SQL mới trong Supabase.");
      else { setRows(body.rows || []); setMessage(""); }
    });
  }, [project]);

  const byDay = new Map<string, Doc[]>();
  for (const row of rows) {
    const day = row.taken_on || "";
    byDay.set(day, [...(byDay.get(day) || []), row]);
  }

  return (
    <div className="space-y-4">
      {message ? <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      <DeskTabs tabs={["Tải hồ sơ", "Ảnh theo ngày"]}>
      {[
      <form key="upload" className="rounded-xl bg-white p-4 ring-1 ring-slate-200" onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const file = data.get("file");
        if (!(file instanceof File) || file.size === 0) {
          setMessage("Chọn ảnh hoặc tệp.");
          return;
        }
        if (!(await askConfirm("Lưu hồ sơ này?"))) return;
        setBusy(true);
        setMessage("Đang nén…");
        try {
          const slim = await prepareDocumentFile(file);
          data.set("file", slim);
        } catch (err) {
          setBusy(false);
          setMessage(err instanceof Error ? err.message : "Không nén được tệp.");
          return;
        }
        setMessage("Đang lưu…");
        const response = await fetch("/api/documents", { method: "POST", body: data });
        const body = await response.json();
        setBusy(false);
        if (!response.ok) { setMessage(body.message || "Không lưu được tệp."); return; }
        form.reset();
        invalidate(`/api/documents?project=${encodeURIComponent(project)}`);
        const fresh = await getJson(`/api/documents?project=${encodeURIComponent(project)}`, true);
        const next = fresh.body as { rows?: Doc[] };
        setRows(next.rows || []);
        setMessage(body.store === "r2" ? "Đã lưu lên R2." : "Đã lưu. Chưa có biến R2 nên tệp nằm trong Supabase, cùng thư mục logic.");
      }}>
        <h2 className="section-title">Ảnh và tệp theo hạng mục</h2>
        <div className="mt-3 grid gap-2 lg:grid-cols-3">
          <ChoiceButtons label="Công trình" name="project_code" value={project} required changeLabel="Đổi công trình" options={projects.map((item) => ({ id: item.code, label: item.name, hint: item.code }))} onChange={(code) => { setProject(code); setTaskId(""); }} />
          <ChoiceButtons label="Hạng mục" name="task_id" value={taskId} empty="Không gắn hạng mục" changeLabel="Đổi hạng mục" options={tasks.map((task) => ({ id: task.id, label: task.subject, hint: task.code || "" }))} onChange={setTaskId} />
          <ChoiceButtons label="Nhân sự trong ảnh" name="worker_id" value={workerId} empty="Không gắn người" changeLabel="Đổi người" options={people.map((person) => ({ id: person.id, label: person.full_name }))} onChange={setWorkerId} />
          <ChoiceButtons label="Vật tư trong ảnh" name="material_price_id" value={materialId} empty="Không gắn vật tư" changeLabel="Đổi vật tư" options={materials.map((item) => ({ id: item.id, label: item.name }))} onChange={setMaterialId} />
          <ChoiceButtons label="Thiết bị trong ảnh" name="equipment_id" value={equipmentId} empty="Không gắn thiết bị" changeLabel="Đổi thiết bị" options={machines.map((item) => ({ id: item.id, label: item.name, hint: item.code }))} onChange={setEquipmentId} />
          <ChoiceButtons label="Loại hồ sơ" name="kind" value={kind} changeLabel="Đổi loại" options={KINDS.map(([value, label]) => ({ id: value, label }))} onChange={setKind} />
          <input name="taken_on" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="rounded-xl border border-slate-200 px-3 py-2" />
          <input name="title" required placeholder="Tiêu đề, ví dụ ảnh đổ bê tông sáng" className="rounded-xl border border-slate-200 px-3 py-2 lg:col-span-2" />
          <input name="note" placeholder="Ghi chú" className="rounded-xl border border-slate-200 px-3 py-2 lg:col-span-2" />
          <div className="grid grid-cols-2 gap-3 lg:col-span-3">
            <label className="flex min-h-14 cursor-pointer items-center justify-center rounded-2xl bg-slate-900 px-3 text-sm font-semibold text-white">
              Chụp ảnh
              <input name="camera" type="file" accept="image/*" capture="environment" className="sr-only" onChange={(event) => {
                const picked = event.target.files?.[0];
                const target = event.currentTarget.form?.elements.namedItem("file");
                if (picked && target instanceof HTMLInputElement) {
                  const data = new DataTransfer();
                  data.items.add(picked);
                  target.files = data.files;
                  setMessage(`Đã chọn ${picked.name}. Bấm Lưu hồ sơ.`);
                }
              }} />
            </label>
            <label className="flex min-h-14 cursor-pointer items-center justify-center rounded-2xl bg-white px-3 text-sm font-semibold text-slate-900 ring-1 ring-slate-300">
              Ảnh, video, PDF hoặc Excel
              <input name="file" type="file" required accept={DOCUMENT_ACCEPT} className="sr-only" onChange={(event) => {
                const picked = event.target.files?.[0];
                setMessage(picked ? `Đã chọn ${picked.name}. Bấm Lưu hồ sơ.` : "");
              }} />
            </label>
          </div>
          <p className="text-sm text-slate-600 lg:col-span-3">Ảnh được thu nhỏ, video được nén xuống 720p và không quá 90 giây trước khi lưu. PDF và Excel giữ nguyên, mỗi tệp không quá 15 MB.</p>
        </div>
        <button disabled={busy} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Lưu hồ sơ</button>
      </form>,
      <div key="days" className="space-y-3">
      {rows.length === 0 ? <p className="rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">Chưa có ảnh. Chọn công trình ở tab Tải hồ sơ.</p> : null}
      {[...byDay.entries()].map(([day, items]) => (
        <section key={day} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="font-semibold">{day}</h2>
          <div className="mt-3 space-y-3">
            {items.some((item) => isImageName(item.file_url)) ? (
              <PhotoReview
                photos={items.filter((item) => isImageName(item.file_url)).map((item) => {
                  const task = tasks.find((row) => row.id === item.task_id);
                  return { id: item.id, url: item.file_url, note: item.note || item.title, caption: [KINDS.find(([value]) => value === item.kind)?.[1], task?.subject].filter(Boolean).join(" · ") };
                })}
              />
            ) : null}
            {items.some((item) => isVideoName(item.file_url)) ? (
              <MediaStrip urls={items.filter((item) => isVideoName(item.file_url)).map((item) => item.file_url)} title="Video hồ sơ" />
            ) : null}
            {items.filter((item) => !isImageName(item.file_url) && !isVideoName(item.file_url)).map((item) => (
              <a key={item.id} href={fileOpenHref(item.file_url) || undefined} target="_blank" rel="noreferrer" className="block rounded-2xl bg-slate-50 px-3 py-3 text-sm font-semibold text-slate-800 ring-1 ring-slate-200">{item.title}</a>
            ))}
          </div>
        </section>
      ))}
      </div>,
      ]}
      </DeskTabs>
    </div>
  );
}
