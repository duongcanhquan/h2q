"use client";

import { FormEvent, useEffect, useState } from "react";
import { DeskTabs } from "@/components/ui/DeskTabs";
import { getJson, invalidate } from "@/lib/api/cache";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { foldSearch } from "@/lib/construction/supplier-catalog";
import { ChoiceButtons } from "@/components/ui/ChoiceButtons";
import { askConfirm } from "@/components/ui/ConfirmHost";

type Place = { id: string; code: string; name: string; kind: string };
type Item = { id: string; code: string; name: string; kind: string; unit: string };
type Party = { id: string; name: string };
type Project = { id: string; code: string; name: string };
type Task = { id: string; code: string; subject: string; project_code: string };
type Person = { id: string; full_name: string };
type Balance = { place: string; place_name: string; item: string; item_kind: string; unit: string; qty: number; value: number };
type Slip = {
  id: string;
  move_id: string;
  status: string;
  code: string;
  kind: string;
  move_date: string;
  item: string;
  unit: string;
  qty: number;
  amount: number;
  place: string;
  destination: string;
  supplier: string;
  project: string;
  task: string;
  receiver: string;
};
type Line = { item_id: string; qty: string; unit_cost: string };
type Machine = { id: string; code: string; name: string; kind: string; status: string; project_id: string; project_code: string };
const MACHINE_STATUS = ["Sẵn sàng", "Đang dùng", "Bảo dưỡng", "Hỏng"];

const KINDS = [
  ["nhap", "Nhập hàng"],
  ["xuat", "Xuất bàn giao"],
  ["chuyen", "Chuyển kho"],
  ["tra", "Nhập trả"],
] as const;
const money = (value: number) => new Intl.NumberFormat("vi-VN").format(Math.round(value || 0));
const field = "field text-sm";

export function StockBoard() {
  const [places, setPlaces] = useState<Place[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [suppliers, setSuppliers] = useState<Party[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [workers, setWorkers] = useState<Person[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [journal, setJournal] = useState<Slip[]>([]);
  const [receiptMoney, setReceiptMoney] = useState(0);
  const [ratesHidden, setRatesHidden] = useState(false);
  const [moveKind, setMoveKind] = useState<"nhap" | "xuat" | "chuyen" | "tra">("nhap");
  const [projectId, setProjectId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [toLocationId, setToLocationId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [receiverId, setReceiverId] = useState("");
  const [placeKind, setPlaceKind] = useState("kho");
  const [itemKind, setItemKind] = useState("vat_lieu");
  const [machineProject, setMachineProject] = useState("");
  const [machineStatus, setMachineStatus] = useState("Sẵn sàng");
  const [lines, setLines] = useState<Line[]>([{ item_id: "", qty: "", unit_cost: "" }]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [findStock, setFindStock] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(force = false) {
    const entry = await getJson("/api/registers/stock", force);
    const body = entry.body as {
      message?: string;
      locations?: Place[];
      items?: Item[];
      suppliers?: Party[];
      projects?: Project[];
      tasks?: Task[];
      workers?: Person[];
      balances?: Balance[];
      journal?: Slip[];
      receipt_money?: number;
      ratesHidden?: boolean;
      equipment?: Machine[];
    };
    if (!entry.ok) {
      setMessage(body.message || "Chưa có sổ kho. Chạy SQL kho trong Supabase.");
      return;
    }
    setPlaces(body.locations || []);
    setItems(body.items || []);
    setSuppliers(body.suppliers || []);
    setProjects(body.projects || []);
    setTasks(body.tasks || []);
    setWorkers(body.workers || []);
    setBalances(body.balances || []);
    setJournal(body.journal || []);
    setReceiptMoney(Number(body.receipt_money) || 0);
    setRatesHidden(Boolean(body.ratesHidden));
    setMachines(body.equipment || []);
    setMessage("");
  }

  useEffect(() => {
    void load();
  }, []);

  async function send(payload: Record<string, unknown>) {
    if (!(await askConfirm("Ghi thay đổi kho này?"))) return false;
    setBusy(true);
    const response = await fetch("/api/registers/stock", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không ghi được.");
      return false;
    }
    invalidate("/api/registers/stock");
    await load(true);
    return true;
  }

  async function onMove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (!locationId) {
      setMessage("Chọn kho.");
      return;
    }
    if (moveKind === "nhap" && !supplierId) {
      setMessage("Chọn nhà cung cấp.");
      return;
    }
    if (moveKind === "chuyen" && !toLocationId) {
      setMessage("Chọn kho đích.");
      return;
    }
    if ((moveKind === "xuat" || moveKind === "tra") && !projectId) {
      setMessage("Chọn công trình.");
      return;
    }
    if (!lines.some((line) => line.item_id && Number(line.qty) > 0)) {
      setMessage("Chọn mặt hàng và số lượng.");
      return;
    }
    const ok = await send({
      move_kind: moveKind,
      location_id: locationId,
      to_location_id: toLocationId,
      supplier_id: supplierId,
      project_id: projectId,
      task_id: taskId,
      receiver_worker_id: receiverId,
      receiver_name: data.get("receiver_name"),
      move_date: data.get("move_date"),
      invoice_no: data.get("invoice_no"),
      note: data.get("note"),
      lines: lines.filter((line) => line.item_id && Number(line.qty) > 0).map((line) => ({
        item_id: line.item_id,
        qty: Number(line.qty),
        unit_cost: Number(line.unit_cost || 0),
      })),
    });
    if (ok) {
      event.currentTarget.reset();
      setLines([{ item_id: "", qty: "", unit_cost: "" }]);
      setProjectId("");
      setLocationId("");
      setToLocationId("");
      setSupplierId("");
      setTaskId("");
      setReceiverId("");
    }
  }

  const projectCode = projects.find((row) => row.id === projectId)?.code || "";

  return (
    <div className="space-y-4">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      <p className="rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-slate-200">Tổng tiền đã nhập hàng: <b>{ratesHidden ? "—" : `${money(receiptMoney)} đ`}</b></p>
      <DeskTabs tabs={["Địa điểm và hàng", "Nhập xuất", "Tồn", "Sổ phiếu", "Thiết bị"]}>
      {[
      <div key="places" className="grid gap-3 lg:grid-cols-2">
        <form className="rounded-2xl bg-white p-4 ring-1 ring-slate-200" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const form = event.currentTarget;
          void send({ kind: "location", code: data.get("code"), name: data.get("name"), place_kind: placeKind, note: data.get("note") }).then((ok) => { if (ok) form.reset(); });
        }}>
          <h2 className="section-title">Địa điểm hoạt động</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input name="code" required placeholder="Mã, ví dụ KHO-1" className={field} />
            <input name="name" required placeholder="Tên kho hoặc công trường" className={field} />
            <div className="grid grid-cols-2 gap-2 sm:col-span-2">
              <button type="button" className={`btn min-h-12 ${placeKind === "kho" ? "btn-primary" : "btn-secondary"}`} onClick={() => setPlaceKind("kho")}>Kho cơ sở</button>
              <button type="button" className={`btn min-h-12 ${placeKind === "cong_truong" ? "btn-primary" : "btn-secondary"}`} onClick={() => setPlaceKind("cong_truong")}>Kho công trường</button>
            </div>
            <input name="note" placeholder="Ghi chú" className={field} />
          </div>
          <button disabled={busy} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Thêm địa điểm</button>
          <ul className="list-rows mt-3 space-y-1 px-1 text-sm">{places.map((place) => <li key={place.id}>{place.code} · {place.name} · {place.kind === "cong_truong" ? "Công trường" : "Kho cơ sở"}</li>)}</ul>
        </form>

        <form className="rounded-2xl bg-white p-4 ring-1 ring-slate-200" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const form = event.currentTarget;
          void send({ kind: "item", code: data.get("code"), name: data.get("name"), unit: data.get("unit"), item_kind: itemKind }).then((ok) => { if (ok) form.reset(); });
        }}>
          <h2 className="section-title">Vật liệu và công cụ</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input name="code" required placeholder="Mã hàng" className={field} />
            <input name="name" required placeholder="Tên hàng" className={field} />
            <input name="unit" required placeholder="Đơn vị" className={field} />
            <div className="grid grid-cols-2 gap-2 sm:col-span-2">
              <button type="button" className={`btn min-h-12 ${itemKind === "vat_lieu" ? "btn-primary" : "btn-secondary"}`} onClick={() => setItemKind("vat_lieu")}>Vật liệu</button>
              <button type="button" className={`btn min-h-12 ${itemKind === "cong_cu" ? "btn-primary" : "btn-secondary"}`} onClick={() => setItemKind("cong_cu")}>Công cụ</button>
            </div>
          </div>
          <button disabled={busy} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Thêm mặt hàng</button>
          <ul className="list-rows mt-3 space-y-1 px-1 text-sm">{items.map((item) => <li key={item.id}>{item.code} · {item.name} · {item.unit} · {item.kind === "cong_cu" ? "Công cụ" : "Vật liệu"}</li>)}</ul>
        </form>
      </div>,

      <form key="slip" className="rounded-xl bg-white p-4 ring-1 ring-slate-200" onSubmit={onMove}>
        <h2 className="section-title">{moveKind === "nhap" ? "Nhập kho" : "Phiếu kho"}</h2>
        <div className="mt-3 grid gap-2 lg:grid-cols-3">
          <div className="grid grid-cols-2 gap-2 lg:col-span-3">
            {KINDS.map(([value, label]) => (
              <button key={value} type="button" className={`btn min-h-12 ${moveKind === value ? "btn-primary" : "btn-secondary"}`} onClick={() => setMoveKind(value)}>{label}</button>
            ))}
          </div>
          <ChoiceButtons label={moveKind === "nhap" ? "Kho nhập" : moveKind === "chuyen" ? "Kho nguồn" : "Kho xuất"} value={locationId} required changeLabel="Đổi kho" options={places.map((place) => ({ id: place.id, label: place.name, hint: place.code }))} onChange={setLocationId} />
          <input name="move_date" type="date" required defaultValue={todayInHoChiMinh()} className={field} />
          {moveKind === "nhap" ? <ChoiceButtons label="Nhà cung cấp" value={supplierId} required changeLabel="Đổi nhà" options={suppliers.map((row) => ({ id: row.id, label: row.name }))} onChange={setSupplierId} /> : null}
          {moveKind === "nhap" ? <input name="invoice_no" placeholder="Số hóa đơn" className={field} /> : null}
          {moveKind === "chuyen" ? <ChoiceButtons label="Kho đích" value={toLocationId} required changeLabel="Đổi kho đích" options={places.map((place) => ({ id: place.id, label: place.name, hint: place.code }))} onChange={setToLocationId} /> : null}
          {moveKind === "nhap" && suppliers.length === 0 ? <p className="text-sm text-[#9A3412] lg:col-span-3">Chưa có nhà cung cấp. Thêm ở mục Nhà cung cấp trước khi nhập.</p> : null}
          {moveKind === "xuat" || moveKind === "tra" ? (
            <>
              <ChoiceButtons label={moveKind === "tra" ? "Công trình trả hàng" : "Công trình nhận"} value={projectId} required changeLabel="Đổi công trình" options={projects.map((project) => ({ id: project.id, label: project.name, hint: project.code }))} onChange={(id) => { setProjectId(id); setTaskId(""); }} />
              <ChoiceButtons label="Hạng mục" value={taskId} empty="Không gắn hạng mục" changeLabel="Đổi hạng mục" options={tasks.filter((task) => task.project_code === projectCode).map((task) => ({ id: task.id, label: task.subject, hint: task.code }))} onChange={setTaskId} />
              <ChoiceButtons label="Nhân sự nhận" value={receiverId} empty="Không chọn người" changeLabel="Đổi người" options={workers.map((worker) => ({ id: worker.id, label: worker.full_name }))} onChange={setReceiverId} />
              <input name="receiver_name" placeholder="Hoặc họ tên người nhận" className={field} />
            </>
          ) : null}
          <input name="note" placeholder="Ghi chú phiếu" className={field} />
        </div>
        <div className="list-rows mt-3 space-y-2">
          {lines.map((line, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-3">
              <ChoiceButtons label="Mặt hàng" value={line.item_id} required changeLabel="Đổi hàng" options={items.map((item) => ({ id: item.id, label: item.name, hint: `${item.code} · ${item.unit}` }))} onChange={(item_id) => setLines(lines.map((row, at) => at === index ? { ...row, item_id } : row))} />
              <input className={field} required type="number" min="0" step="0.001" placeholder="Số lượng" value={line.qty} onChange={(event) => setLines(lines.map((row, at) => at === index ? { ...row, qty: event.target.value } : row))} />
              {moveKind === "nhap" ? <input className={field} required type="number" min="0" step="1" placeholder="Đơn giá nhập" value={line.unit_cost} onChange={(event) => setLines(lines.map((row, at) => at === index ? { ...row, unit_cost: event.target.value } : row))} /> : <span className="self-center text-sm text-slate-500">Giá vốn lấy theo tồn</span>}
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <button type="button" className="rounded-xl bg-white px-4 py-2 text-sm ring-1 ring-slate-200" onClick={() => setLines([...lines, { item_id: "", qty: "", unit_cost: "" }])}>Thêm dòng</button>
          <button disabled={busy || (moveKind === "nhap" && suppliers.length === 0)} className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">{moveKind === "nhap" ? "Nhập kho" : "Lưu nháp"}</button>
        </div>
      </form>,

      <section key="stock" className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="section-title">Tồn theo địa điểm</h2>
          <input className={field} placeholder="Tìm hàng hoặc kho" value={findStock} onChange={(event) => setFindStock(event.target.value)} />
        </div>
        <div className="phone-table mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-slate-500"><tr><th className="py-2">Địa điểm</th><th>Hàng</th><th>Loại</th><th className="text-right">Số lượng</th><th className="text-right">Giá trị còn</th></tr></thead>
            <tbody className="list-rows">
              {balances.filter((row) => !foldSearch(findStock) || foldSearch(`${row.place} ${row.place_name} ${row.item}`).includes(foldSearch(findStock))).map((row) => (
                <tr key={`${row.place}-${row.item}`} className="border-t border-slate-100">
                  <td className="py-2" data-label="Địa điểm">{row.place} · {row.place_name}</td>
                  <td data-label="Hàng">{row.item}</td>
                  <td data-label="Loại">{row.item_kind === "cong_cu" ? "Công cụ" : "Vật liệu"}</td>
                  <td className="text-right" data-label="Số lượng">{row.qty} {row.unit}</td>
                  <td className="text-right" data-label="Giá trị còn">{ratesHidden ? "—" : money(row.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {balances.length === 0 ? <p className="mt-3 text-sm text-slate-500">Chưa có tồn. Nhập kho ở tab Nhập xuất.</p> : null}
        </div>
      </section>,

      <section key="journal" className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="section-title">Phiếu gần đây</h2>
        <div className="phone-table mt-3 overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="text-slate-500"><tr><th className="py-2">Số</th><th>Ngày</th><th>Việc</th><th>Hàng</th><th className="text-right">SL</th><th className="text-right">Tiền</th><th>Từ</th><th>Đến</th><th>Ai nhận</th></tr></thead>
            <tbody className="list-rows">
              {journal.map((row) => (
                <tr key={row.id} className="border-t border-slate-100">
                  <td className="py-2" data-label="Số">
                    {row.code}{row.status === "posted" ? " · Đã ghi" : ""}
                    {row.status === "draft" ? (
                      <span className="phone-actions mt-1 flex flex-wrap gap-2">
                        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void send({ kind: "post_move", id: row.move_id })}>
                          Ghi sổ
                        </button>
                        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void send({ kind: "void_move", id: row.move_id })}>
                          Hủy nháp
                        </button>
                      </span>
                    ) : null}
                  </td>
                  <td data-label="Ngày">{row.move_date}</td>
                  <td data-label="Việc">{KINDS.find(([value]) => value === row.kind)?.[1]}</td>
                  <td data-label="Hàng">{row.item}</td>
                  <td className="text-right" data-label="SL">{row.qty} {row.unit}</td>
                  <td className="text-right" data-label="Tiền">{row.kind === "nhap" ? (ratesHidden ? "—" : money(row.amount)) : ""}</td>
                  <td data-label="Từ">{row.place}{row.supplier ? ` · ${row.supplier}` : ""}</td>
                  <td data-label="Đến">{row.destination || row.project}{row.task ? ` · ${row.task}` : ""}</td>
                  <td data-label="Ai nhận">{row.receiver}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>,

      <div key="machines" className="grid gap-3 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <form className="rounded-2xl bg-white p-4 ring-1 ring-slate-200" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const form = event.currentTarget;
          void send({ kind: "equipment", code: data.get("code"), name: data.get("name"), equipment_kind: data.get("equipment_kind"), project_id: machineProject, status: machineStatus }).then((ok) => { if (ok) { form.reset(); setMachineProject(""); setMachineStatus("Sẵn sàng"); } });
        }}>
          <h2 className="section-title">Thêm thiết bị</h2>
          <div className="mt-3 grid gap-2">
            <input name="code" required placeholder="Mã máy" className={field} />
            <input name="name" required placeholder="Tên máy" className={field} />
            <input name="equipment_kind" placeholder="Loại, ví dụ máy hàn" className={field} />
            <ChoiceButtons label="Công trình" value={machineProject} empty="Trong kho, chưa ra công trình" changeLabel="Đổi công trình" options={projects.map((project) => ({ id: project.id, label: project.name, hint: project.code }))} onChange={setMachineProject} />
            <div className="grid grid-cols-2 gap-2">
              {MACHINE_STATUS.map((status) => (
                <button key={status} type="button" className={`btn min-h-12 ${machineStatus === status ? "btn-primary" : "btn-secondary"}`} onClick={() => setMachineStatus(status)}>{status}</button>
              ))}
            </div>
          </div>
          <button disabled={busy} className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white">Thêm thiết bị</button>
        </form>
        <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="section-title">Máy đang quản lý</h2>
          <div className="list-rows mt-3 space-y-2">
            {machines.map((item) => (
              <MachinePlace key={item.id} item={item} projects={projects} busy={busy} onSave={(project_id, status) => void send({ kind: "equipment_place", id: item.id, equipment_kind: item.kind, project_id, status })} />
            ))}
            {machines.length === 0 ? <p className="text-sm text-slate-500">Chưa có thiết bị.</p> : null}
          </div>
        </section>
      </div>,
      ]}
      </DeskTabs>
    </div>
  );
}

function MachinePlace({
  item,
  projects,
  busy,
  onSave,
}: {
  item: Machine;
  projects: Project[];
  busy: boolean;
  onSave: (projectId: string, status: string) => void;
}) {
  const [status, setStatus] = useState(item.status);
  const [projectId, setProjectId] = useState(item.project_id || "");
  return (
    <form
      className="grid gap-2 rounded-xl bg-slate-50 p-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(projectId, status);
      }}
    >
      <p className="text-sm"><b>{item.code}</b> · {item.name}{item.kind ? ` · ${item.kind}` : ""}</p>
      <div className="grid grid-cols-2 gap-2">
        {MACHINE_STATUS.map((row) => (
          <button key={row} type="button" className={`btn min-h-12 ${status === row ? "btn-primary" : "btn-secondary"}`} onClick={() => setStatus(row)}>{row}</button>
        ))}
      </div>
      <ChoiceButtons label="Công trình" value={projectId} empty="Trong kho" changeLabel="Đổi công trình" options={projects.map((project) => ({ id: project.id, label: project.name, hint: project.code }))} onChange={setProjectId} />
      <button disabled={busy} className="btn btn-primary min-h-12">Lưu</button>
    </form>
  );
}
