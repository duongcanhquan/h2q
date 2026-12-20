"use client";

import { FormEvent, useEffect, useState } from "react";
import { getJson, invalidate } from "@/lib/api/cache";
import {
  MACHINE_PAPER_KINDS,
  PERSON_PAPER_KINDS,
  PROJECT_PAPER_KINDS,
  paperKindLabel,
  paperStatusLabel,
  trackCounts,
} from "@/lib/construction/papers";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { PaperCapture } from "@/components/manage/PaperCapture";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { Spinner } from "@/components/ui/Spinner";

type Project = { id: string; code: string; name: string };
type Track = { kind: string; status: string };
type Person = { id: string; name: string; role: string; tracks: Track[] };
type Machine = { id: string; code: string; name: string; tracks: Track[] };
type Paper = { id: string; ownerId: string; kind: string; title: string; paperNo: string; issuedOn: string; expiresOn: string; fileUrl: string };
type Named = { id: string; name: string; code?: string };

const field = "field text-sm";
const TONE: Record<string, string> = {
  thieu: "bg-amber-50 text-amber-950 ring-amber-200",
  sap_het: "bg-orange-50 text-orange-950 ring-orange-200",
  het_han: "bg-red-50 text-red-900 ring-red-200",
  du: "bg-emerald-50 text-emerald-950 ring-emerald-200",
};

function StatusChip({ status }: { status: string }) {
  return (
    <span className={`inline-flex min-h-8 items-center rounded-full px-2.5 text-sm font-medium ring-1 ${TONE[status] || TONE.thieu}`}>
      {paperStatusLabel(status)}
    </span>
  );
}

export function GateBoard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [code, setCode] = useState("");
  const [date, setDate] = useState(todayInHoChiMinh());
  const [tab, setTab] = useState<"theo-doi" | "vao-cong" | "theo-ngay">("theo-doi");
  const [people, setPeople] = useState<Person[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [allPeople, setAllPeople] = useState<Named[]>([]);
  const [allMachines, setAllMachines] = useState<Named[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [dayPeople, setDayPeople] = useState<Named[]>([]);
  const [dayTasks, setDayTasks] = useState<{ id: string; code: string; subject: string }[]>([]);
  const [dayVehicles, setDayVehicles] = useState<{ id: string; equipmentId: string; name: string; code: string }[]>([]);
  const [canEditPerson, setCanEditPerson] = useState(false);
  const [canEditGate, setCanEditGate] = useState(false);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<Record<string, string>>({});

  async function load(nextCode = code, nextDate = date, force = false) {
    setLoading(true);
    const query = nextCode ? `?project=${encodeURIComponent(nextCode)}&date=${encodeURIComponent(nextDate)}` : "";
    const entry = await getJson(`/api/papers${query}`, force);
    const body = entry.body as {
      message?: string;
      projects?: Project[];
      people?: Person[];
      machines?: Machine[];
      allPeople?: Named[];
      allMachines?: Named[];
      papers?: Paper[];
      dayPeople?: Named[];
      dayTasks?: { id: string; code: string; subject: string }[];
      dayVehicles?: { id: string; equipmentId: string; name: string; code: string }[];
      canEditPerson?: boolean;
      canEditGate?: boolean;
      sqlMissing?: boolean;
    };
    if (!entry.ok) {
      setMessage(body.message || "Không tải được hồ sơ vào cổng.");
      setLoading(false);
      return;
    }
    setProjects(body.projects || []);
    if (!nextCode && body.projects?.[0] && !body.people) {
      setCode(body.projects[0].code);
      await load(body.projects[0].code, nextDate, force);
      return;
    }
    if (!nextCode && body.projects?.[0]) setCode(body.projects[0].code);
    setPeople(body.people || []);
    setMachines(body.machines || []);
    setAllPeople(body.allPeople || []);
    setAllMachines(body.allMachines || []);
    setPapers(body.papers || []);
    setDayPeople(body.dayPeople || []);
    setDayTasks(body.dayTasks || []);
    setDayVehicles(body.dayVehicles || []);
    setCanEditPerson(Boolean(body.canEditPerson));
    setCanEditGate(Boolean(body.canEditGate));
    setMessage(body.sqlMissing ? "Chưa chạy file SQL hồ sơ vào cổng trên Supabase." : "");
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function send(payload: Record<string, unknown>, ok = "Đã lưu.") {
    setBusy(true);
    const response = await fetch("/api/papers", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ project: code, date, ...payload }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không lưu được.");
      return false;
    }
    invalidate("/api/papers");
    await load(code, date, true);
    setNotice(ok);
    return true;
  }

  function papersOf(ownerId: string) {
    return papers.filter((paper) => paper.ownerId === ownerId);
  }

  function fileOf(key: string) {
    return files[key] || "";
  }

  function setFile(key: string, url: string) {
    setFiles((current) => ({ ...current, [key]: url }));
  }

  const counts = trackCounts([...people, ...machines]);
  const projectId = projects.find((project) => project.code === code)?.id || "";

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-slate-700">Giấy tờ ghi để theo dõi. Thiếu giấy không chặn bắt đầu chạy, chấm công hay báo cáo ngày.</p>
      <form className="grid gap-3 sm:grid-cols-[1fr_12rem_auto]" onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void load(code, date, true);
      }}>
        <label className="text-sm font-medium text-slate-800">Công trình
          <select className={`${field} mt-1`} value={code} onChange={(event) => { setCode(event.target.value); void load(event.target.value, date, true); }}>
            {projects.map((project) => <option key={project.id} value={project.code}>{project.code} · {project.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-800">Ngày
          <input type="date" className={`${field} mt-1`} value={date} onChange={(event) => { setDate(event.target.value); void load(code, event.target.value, true); }} />
        </label>
        <button type="submit" className="btn btn-primary self-end">Xem</button>
      </form>
      <div role="tablist" aria-label="Phần hồ sơ vào cổng" className="desk-tabs ledger-tabs">
        {([["theo-doi", "Theo dõi"], ["vao-cong", "Vào cổng"], ["theo-ngay", "Theo ngày"]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "is-on" : ""} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      {message ? <ErrorBanner message={message} /> : null}
      {notice && !message ? <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-950 ring-1 ring-emerald-200" role="status">{notice}</p> : null}
      {loading ? <p className="flex items-center gap-2 text-sm text-slate-700" role="status"><Spinner /> Đang tải hồ sơ…</p> : null}
      {!loading && projects.length === 0 ? <p className="text-sm text-slate-700">Chưa có công trình để ghi hồ sơ. Nhờ quản lý mở công trình trước.</p> : null}
      {tab === "theo-doi" && !loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Tổng giấy theo trạng thái">
            {([["thieu", counts.thieu], ["sap_het", counts.sap_het], ["het_han", counts.het_han], ["du", counts.du]] as const).map(([status, count]) => (
              <div key={status} className={`rounded-2xl px-3 py-3 ring-1 ${TONE[status]}`}>
                <p className="text-sm font-medium">{paperStatusLabel(status)}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{count}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {people.map((person) => (
              <article key={person.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <h2 className="font-semibold text-slate-950">{person.name}</h2>
                <p className="text-sm text-slate-600">{person.role || "Người vào cổng"}</p>
                <ul className="mt-3 space-y-2">
                  {person.tracks.map((track) => (
                    <li key={track.kind} className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-800">
                      <span>{paperKindLabel(track.kind)}</span>
                      <StatusChip status={track.status} />
                    </li>
                  ))}
                </ul>
              </article>
            ))}
            {machines.map((machine) => (
              <article key={machine.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <h2 className="font-semibold text-slate-950">{machine.code} · {machine.name}</h2>
                <ul className="mt-3 space-y-2">
                  {machine.tracks.map((track) => (
                    <li key={track.kind} className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-800">
                      <span>{paperKindLabel(track.kind)}</span>
                      <StatusChip status={track.status} />
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          {people.length === 0 && machines.length === 0 ? <p className="text-sm text-slate-700">Chưa có danh sách vào cổng. Mở tab Vào cổng rồi bấm Lấy người và máy đang gắn.</p> : null}
        </div>
      ) : null}
      {tab === "vao-cong" && !loading ? (
        <div className="space-y-4">
          {canEditGate ? (
            <button type="button" disabled={busy} className="btn btn-primary" onClick={() => void send({ kind: "fill_gate" }, "Đã lấy người và máy đang gắn.")}>Lấy người và máy đang gắn</button>
          ) : <p className="text-sm text-slate-700">Bạn xem được danh sách. Admin hiện trường mới sửa danh sách và giấy máy.</p>}
          <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="font-semibold text-slate-950">Người vào cổng</h2>
            {people.map((person) => (
              <div key={person.id} className="mt-4 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-slate-950">{person.name}</h3>
                  {canEditGate ? <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { if (window.confirm(`Bỏ ${person.name} khỏi danh sách vào cổng?`)) void send({ kind: "gate_person_remove", worker_id: person.id }, "Đã bỏ người khỏi danh sách."); }}>Bỏ khỏi danh sách</button> : null}
                </div>
                {papersOf(person.id).map((paper) => (
                  <PaperRow
                    key={paper.id}
                    paper={paper}
                    canEdit={canEditPerson}
                    busy={busy}
                    folder="cong-nhan"
                    onFile={(url) => void send({ kind: "person_paper_file", id: paper.id, file_url: url }, "Đã lưu ảnh giấy.")}
                    onRemove={() => { if (window.confirm("Xóa giấy này?")) void send({ kind: "person_paper_remove", id: paper.id }, "Đã xóa giấy."); }}
                  />
                ))}
                {canEditPerson ? (
                  <PaperForm
                    kinds={PERSON_PAPER_KINDS}
                    fileUrl={fileOf(`person-${person.id}`)}
                    busy={busy}
                    folder="cong-nhan"
                    submitLabel="Thêm giấy người"
                    onFile={(url) => setFile(`person-${person.id}`, url)}
                    onSubmit={(payload) => void send({ kind: "person_paper", worker_id: person.id, ...payload, file_url: fileOf(`person-${person.id}`) }, "Đã thêm giấy người.").then((ok) => { if (ok) setFile(`person-${person.id}`, ""); })}
                  />
                ) : null}
              </div>
            ))}
            {people.length === 0 ? <p className="mt-2 text-sm text-slate-700">Chưa có người trong danh sách.</p> : null}
            {canEditGate ? (
              <form className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]" onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void send({ kind: "gate_person", worker_id: data.get("worker_id") }, "Đã thêm người.");
              }}>
                <label className="text-sm font-medium text-slate-800">Thêm người
                  <select name="worker_id" className={`${field} mt-1`}>
                    {allPeople.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                  </select>
                </label>
                <button disabled={busy} className="btn btn-secondary self-end">Thêm người</button>
              </form>
            ) : null}
          </section>
          <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="font-semibold text-slate-950">Máy và xe vào cổng</h2>
            {machines.map((machine) => (
              <div key={machine.id} className="mt-4 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-slate-950">{machine.code} · {machine.name}</h3>
                  {canEditGate ? <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { if (window.confirm(`Bỏ ${machine.name} khỏi danh sách vào cổng?`)) void send({ kind: "gate_machine_remove", equipment_id: machine.id }, "Đã bỏ máy khỏi danh sách."); }}>Bỏ khỏi danh sách</button> : null}
                </div>
                {papersOf(machine.id).map((paper) => (
                  <PaperRow
                    key={paper.id}
                    paper={paper}
                    canEdit={canEditGate}
                    busy={busy}
                    folder="cong-trinh"
                    onFile={(url) => void send({ kind: "machine_paper_file", id: paper.id, file_url: url }, "Đã lưu ảnh giấy.")}
                    onRemove={() => { if (window.confirm("Xóa giấy này?")) void send({ kind: "machine_paper_remove", id: paper.id }, "Đã xóa giấy."); }}
                  />
                ))}
                {canEditGate ? (
                  <PaperForm
                    kinds={MACHINE_PAPER_KINDS}
                    fileUrl={fileOf(`machine-${machine.id}`)}
                    busy={busy}
                    folder="cong-trinh"
                    submitLabel="Thêm giấy máy"
                    onFile={(url) => setFile(`machine-${machine.id}`, url)}
                    onSubmit={(payload) => void send({ kind: "machine_paper", equipment_id: machine.id, ...payload, file_url: fileOf(`machine-${machine.id}`) }, "Đã thêm giấy máy.").then((ok) => { if (ok) setFile(`machine-${machine.id}`, ""); })}
                  />
                ) : null}
              </div>
            ))}
            {machines.length === 0 ? <p className="mt-2 text-sm text-slate-700">Chưa có máy trong danh sách.</p> : null}
            {canEditGate ? (
              <form className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]" onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void send({ kind: "gate_machine", equipment_id: data.get("equipment_id") }, "Đã thêm máy.");
              }}>
                <label className="text-sm font-medium text-slate-800">Thêm máy
                  <select name="equipment_id" className={`${field} mt-1`}>
                    {allMachines.map((machine) => <option key={machine.id} value={machine.id}>{machine.code} · {machine.name}</option>)}
                  </select>
                </label>
                <button disabled={busy} className="btn btn-secondary self-end">Thêm máy</button>
              </form>
            ) : null}
          </section>
          <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="font-semibold text-slate-950">Giấy công trình</h2>
            {papersOf(projectId).map((paper) => (
              <PaperRow
                key={paper.id}
                paper={paper}
                canEdit={canEditGate}
                busy={busy}
                folder="cong-trinh"
                onFile={(url) => void send({ kind: "project_paper_file", id: paper.id, file_url: url }, "Đã lưu ảnh giấy.")}
                onRemove={() => { if (window.confirm("Xóa giấy này?")) void send({ kind: "project_paper_remove", id: paper.id }, "Đã xóa giấy."); }}
              />
            ))}
            {canEditGate ? (
              <PaperForm
                kinds={PROJECT_PAPER_KINDS}
                fileUrl={fileOf("project")}
                busy={busy}
                folder="cong-trinh"
                submitLabel="Thêm giấy công trình"
                onFile={(url) => setFile("project", url)}
                onSubmit={(payload) => void send({ kind: "project_paper", ...payload, file_url: fileOf("project") }, "Đã thêm giấy công trình.").then((ok) => { if (ok) setFile("project", ""); })}
              />
            ) : null}
          </section>
        </div>
      ) : null}
      {tab === "theo-ngay" && !loading ? (
        <div className="space-y-4">
          {canEditGate ? (
            <button type="button" disabled={busy} className="btn btn-primary" onClick={() => void send({ kind: "fill_day" }, "Đã lấy xe đang vào cổng.")}>Lấy xe vào cổng trong ngày</button>
          ) : null}
          <p className="text-sm text-slate-700">Hạng mục lấy từ nhật ký trong ngày. Người có mặt lấy từ chấm công. Nút trên chỉ điền xe đang nằm trong danh sách vào cổng.</p>
          <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="font-semibold text-slate-950">Hạng mục trong ngày</h2>
            {dayTasks.map((task) => <p key={task.id} className="mt-2 text-sm text-slate-800">{task.code} · {task.subject}</p>)}
            {dayTasks.length === 0 ? <p className="mt-2 text-sm text-slate-700">Ngày này chưa có hạng mục.</p> : null}
          </section>
          <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="font-semibold text-slate-950">Người có mặt</h2>
            {dayPeople.map((person) => (
              <div key={person.id} className="mt-3 border-t border-slate-100 pt-3">
                <p className="font-medium text-slate-950">{person.name}</p>
                {papersOf(person.id).map((paper) => (
                  <p key={paper.id} className="mt-1 text-sm text-slate-700">
                    {paper.title}{paper.fileUrl ? " · đã có ảnh" : " · chưa có ảnh"}
                    {paper.fileUrl ? <> · <a href={paper.fileUrl} target="_blank" rel="noreferrer" className="font-semibold text-[#9A3412]">Xem</a></> : null}
                  </p>
                ))}
              </div>
            ))}
            {dayPeople.length === 0 ? <p className="mt-2 text-sm text-slate-700">Chưa có người chấm công trong ngày.</p> : null}
          </section>
          <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <h2 className="font-semibold text-slate-950">Xe vào cổng trong ngày</h2>
            {dayVehicles.map((vehicle) => (
              <div key={vehicle.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{vehicle.code} · {vehicle.name}</span>
                {canEditGate ? <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { if (window.confirm(`Bỏ ${vehicle.name} khỏi ngày này?`)) void send({ kind: "day_vehicle_remove", id: vehicle.id }, "Đã bỏ xe."); }}>Bỏ xe</button> : null}
              </div>
            ))}
            {canEditGate ? (
              <form className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]" onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void send({ kind: "day_vehicle", equipment_id: data.get("equipment_id") }, "Đã thêm xe trong ngày.");
              }}>
                <label className="text-sm font-medium text-slate-800">Thêm xe
                  <select name="equipment_id" className={`${field} mt-1`}>
                    {allMachines.map((machine) => <option key={machine.id} value={machine.id}>{machine.code} · {machine.name}</option>)}
                  </select>
                </label>
                <button disabled={busy} className="btn btn-secondary self-end">Thêm xe trong ngày</button>
              </form>
            ) : null}
          </section>
        </div>
      ) : null}
    </div>
  );
}

function PaperRow({
  paper,
  canEdit,
  busy,
  folder,
  onFile,
  onRemove,
}: {
  paper: Paper;
  canEdit: boolean;
  busy: boolean;
  folder: "cong-nhan" | "cong-trinh";
  onFile: (url: string) => void;
  onRemove: () => void;
}) {
  return (
    <div className="mt-3 rounded-xl bg-slate-50 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-sm text-slate-800">
          {paper.title}{paper.paperNo ? ` · ${paper.paperNo}` : ""}{paper.expiresOn ? ` · hết hạn ${paper.expiresOn}` : ""}{paper.fileUrl ? " · đã có ảnh" : " · chưa có ảnh"}
        </p>
        {canEdit ? <button type="button" className="btn btn-secondary" disabled={busy} onClick={onRemove}>Xóa giấy</button> : null}
      </div>
      {canEdit ? <PaperCapture folder={folder} fileUrl={paper.fileUrl} disabled={busy} onUploaded={onFile} /> : paper.fileUrl ? <a href={paper.fileUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#9A3412]">Xem</a> : null}
    </div>
  );
}

function PaperForm({
  kinds,
  fileUrl,
  busy,
  folder,
  submitLabel,
  onFile,
  onSubmit,
}: {
  kinds: readonly string[];
  fileUrl: string;
  busy: boolean;
  folder: "cong-nhan" | "cong-trinh";
  submitLabel: string;
  onFile: (url: string) => void;
  onSubmit: (payload: Record<string, string>) => void;
}) {
  return (
    <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      onSubmit({
        paper_kind: String(data.get("paper_kind") || ""),
        paper_no: String(data.get("paper_no") || ""),
        issued_on: String(data.get("issued_on") || ""),
        expires_on: String(data.get("expires_on") || ""),
      });
    }}>
      <label className="text-sm font-medium text-slate-800">Loại giấy
        <select name="paper_kind" className={`${field} mt-1`} defaultValue={kinds[0]}>
          {kinds.map((kind) => <option key={kind} value={kind}>{paperKindLabel(kind)}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium text-slate-800">Số giấy
        <input name="paper_no" className={`${field} mt-1`} />
      </label>
      <label className="text-sm font-medium text-slate-800">Ngày cấp
        <input name="issued_on" type="date" className={`${field} mt-1`} />
      </label>
      <label className="text-sm font-medium text-slate-800">Ngày hết hạn
        <input name="expires_on" type="date" className={`${field} mt-1`} />
      </label>
      <div className="sm:col-span-2">
        <p className="text-sm font-medium text-slate-800">Ảnh hoặc file scan</p>
        <PaperCapture folder={folder} fileUrl={fileUrl} disabled={busy} onUploaded={onFile} />
      </div>
      <button disabled={busy} className="btn btn-secondary sm:col-span-2">{submitLabel}</button>
    </form>
  );
}
