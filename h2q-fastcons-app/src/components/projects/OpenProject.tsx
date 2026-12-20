"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { getJson, invalidate } from "@/lib/api/cache";
import { LookupField } from "@/components/ui/LookupField";
import { PhotoCapture, type PhotoItem } from "@/components/report/PhotoCapture";
import { DOCUMENT_ACCEPT } from "@/lib/media/kinds";
import { prepareDocumentFile } from "@/lib/media/compress";

type Account = { id: string; full_name: string | null; email: string | null };
type Customer = { id: string; name: string };
type Worker = { id: string; full_name: string; role_title: string | null };
type Picked = { id: string; name: string };

export function OpenProject({ onCreated, onClose }: { onCreated: (code: string) => void; onClose: () => void }) {
  const router = useRouter();
  const [mode, setMode] = useState<"thuc_dia" | "truc_tiep">("thuc_dia");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [crew, setCrew] = useState<Picked[]>([]);
  const [bosses, setBosses] = useState<Picked[]>([]);
  const [customer, setCustomer] = useState({ id: "", name: "", created: false });
  const [engineer, setEngineer] = useState({ id: "", name: "" });
  const [lead, setLead] = useState({ id: "", name: "" });
  const [heads, setHeads] = useState<{ key: string; title: string; photos: PhotoItem[] }[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [head, setHead] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    code: "",
    name: "",
    site_address: "",
    expected_start_date: "",
    expected_end_date: "",
    requirement: "",
    proposal: "",
    caution: "",
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void getJson("/api/directory").then((entry) => {
        const body = (entry.body || {}) as { accounts?: Account[]; customers?: Customer[]; workers?: Worker[] };
        if (!entry.ok) return;
        setAccounts(body.accounts || []);
        setCustomers(body.customers || []);
        setWorkers(body.workers || []);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function addHead() {
    const title = head.trim();
    if (!title) return;
    setHeads((rows) => [...rows, { key: crypto.randomUUID(), title, photos: [] }]);
    setHead("");
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (customer.name && !customer.id && !customer.created) {
      setError("Chọn khách hàng trong danh sách, hoặc bấm Tạo mới khi không thấy.");
      return;
    }
    if (mode === "thuc_dia" && !engineer.id) {
      setError("Gõ tên và chọn kỹ sư có trong danh sách.");
      return;
    }
    if (mode === "truc_tiep" && !bosses.length) {
      setError("Gõ tên và chọn kỹ sư quản lý có trong danh sách.");
      return;
    }
    if (heads.some((item) => item.photos.some((photo) => photo.uploading))) {
      setError("Ảnh đang lưu. Đợi xong rồi tạo.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          customer_id: customer.id,
          customer: customer.name,
          new_customer_name: customer.created ? customer.name : "",
          engineer_id: engineer.id,
          lead_id: lead.id,
          manager_id: bosses[0]?.id || "",
          manager_ids: bosses.map((person) => person.id),
          worker_ids: crew.map((person) => person.id),
          mode,
          heads: heads.map((item) => ({
            title: item.title,
            photos: item.photos.map((photo) => photo.remoteUrl).filter((url): url is string => Boolean(url)),
          })),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string; code?: string; survey?: { id?: string }; warning?: string };
      if (!response.ok || !data.code) throw new ApiError(data.message || "Không mở được công trình.", response.status);
      invalidate("/api/projects");
      invalidate("/api/surveys");
      let uploadFailed = false;
      for (const file of files) {
        const slim = await prepareDocumentFile(file);
        const body = new FormData();
        body.set("file", slim);
        body.set("kind", "tep");
        body.set("title", slim.name || "Tài liệu kỹ thuật");
        body.set("project_code", data.code);
        const uploaded = await fetch("/api/documents", { method: "POST", body, credentials: "include" });
        if (!uploaded.ok) {
          const failed = (await uploaded.json().catch(() => ({}))) as { message?: string };
          setError(failed.message || "Công trình đã mở nhưng chưa lưu được file kỹ thuật.");
          uploadFailed = true;
        }
      }
      if (uploadFailed) {
        setBusy(false);
        return;
      }
      if (data.survey?.id) {
        router.push(`/surveys/${data.survey.id}`);
        return;
      }
      if (data.warning) setError(data.warning);
      onCreated(data.code);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không mở được công trình.");
      setBusy(false);
    }
  }

  const field = "field text-sm";

  return (
    <form onSubmit={onSubmit} className="glass-card space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-950">Mở công trình mới</h2>
        <button type="button" onClick={onClose} className="min-h-11 px-3 text-sm font-semibold text-[#9A3412]">Đóng</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setMode("thuc_dia")} className={`min-h-11 rounded-xl px-2 py-2 text-sm font-semibold leading-tight text-balance ${mode === "thuc_dia" ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>Giao thực địa</button>
        <button type="button" onClick={() => setMode("truc_tiep")} className={`min-h-11 rounded-xl px-2 py-2 text-sm font-semibold leading-tight text-balance ${mode === "truc_tiep" ? "bg-[#EA580C] text-[#111111]" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>Tạo chi tiết dự án</button>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        <input className={field} placeholder="Mã công trình" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} required />
        <input className={field} placeholder="Tên công trình" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
        <LookupField
          label="Khách hàng"
          text={customer.name}
          createKind="customer"
          options={customers.map((item) => ({ id: item.id, label: item.name }))}
          onPick={(option) => {
            setCustomers((rows) => rows.some((row) => row.id === option.id) ? rows : [...rows, { id: option.id, name: option.label }]);
            setCustomer({ id: option.id, name: option.label, created: false });
          }}
        />
        <input className={`${field} sm:col-span-2`} placeholder="Địa chỉ hiện trường" value={form.site_address} onChange={(event) => setForm({ ...form, site_address: event.target.value })} />
        <label className="sm:col-span-2 block space-y-1 text-sm text-slate-700">
          File kỹ thuật
          <input className={field} type="file" accept={DOCUMENT_ACCEPT} multiple onChange={(event) => setFiles(Array.from(event.target.files || []))} />
        </label>
        {files.length ? <p className="sm:col-span-2 text-sm text-slate-600">{files.length} file sẽ lưu vào công trình này.</p> : null}
      </div>
      {mode === "thuc_dia" ? (
        <p className="text-sm text-slate-600">Giao thực địa thì công trình ở trạng thái chuẩn bị. Kỹ sư chỉ làm gói khảo sát. Nếu đã đủ hạng mục và ngày, quản lý vẫn bấm Bắt đầu chạy được.</p>
      ) : (
        <p className="text-sm text-slate-600">Tạo chi tiết dự án khi đã rõ việc. Thêm hạng mục, người và ngày, rồi bấm Bắt đầu chạy.</p>
      )}
      {mode === "thuc_dia" ? (
        <LookupField
          label="Kỹ sư đi thực địa"
          placeholder="Gõ tên kỹ sư"
          text={engineer.name}
          options={accounts.map((account) => ({ id: account.id, label: account.full_name || account.email || "Không tên", hint: account.email || "" }))}
          onPick={(option) => setEngineer({ id: option.id, name: option.label })}
        />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          <p className="sm:col-span-2 text-sm text-slate-600">Gán nhân công và kỹ sư quản lý. Kỹ sư quản lý chấm công và sửa được công trình này. Mỗi hạng mục thêm xong thì chụp hoặc tải ảnh.</p>
          <LookupField
            label="Người theo dõi"
            placeholder="Gõ tên người theo dõi"
            text={lead.name}
            options={accounts.map((account) => ({ id: account.id, label: account.full_name || account.email || "Không tên", hint: account.email || "" }))}
            onPick={(option) => setLead({ id: option.id, name: option.label })}
          />
          <div>
            <LookupField
              key={bosses.map((person) => person.id).join()}
              label="Kỹ sư quản lý"
              placeholder="Gõ tên kỹ sư quản lý"
              text=""
              options={accounts.filter((account) => !bosses.some((person) => person.id === account.id)).map((account) => ({ id: account.id, label: account.full_name || account.email || "Không tên", hint: account.email || "" }))}
              onPick={(option) => setBosses((rows) => [...rows, { id: option.id, name: option.label }])}
            />
            <PickedList rows={bosses} onRemove={(id) => setBosses((rows) => rows.filter((person) => person.id !== id))} />
          </div>
          <div className="sm:col-span-2">
            <LookupField
              key={crew.map((person) => person.id).join()}
              label="Nhân công"
              placeholder="Gõ tên nhân công"
              text=""
              createKind="worker"
              options={workers.filter((worker) => !crew.some((person) => person.id === worker.id)).map((worker) => ({ id: worker.id, label: worker.full_name, hint: worker.role_title || "" }))}
              onPick={(option) => {
                setWorkers((rows) => rows.some((row) => row.id === option.id) ? rows : [...rows, { id: option.id, full_name: option.label, role_title: option.hint || null }]);
                setCrew((rows) => rows.some((row) => row.id === option.id) ? rows : [...rows, { id: option.id, name: option.label }]);
              }}
            />
            <PickedList rows={crew} onRemove={(id) => setCrew((rows) => rows.filter((person) => person.id !== id))} />
          </div>
          <div className="sm:col-span-2 flex gap-2">
            <input className={field} placeholder="Hạng mục" value={head} onChange={(event) => setHead(event.target.value)} />
            <button type="button" onClick={addHead} className="btn btn-secondary shrink-0">Thêm</button>
          </div>
          {heads.length ? (
            <ul className="list-rows sm:col-span-2 space-y-3">
              {heads.map((item) => (
                <li key={item.key} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                  <p className="font-semibold text-slate-950">{item.title}</p>
                  <div className="mt-2">
                    <PhotoCapture
                      value={item.photos}
                      onChange={(photos) => setHeads((rows) => rows.map((row) => row.key === item.key ? { ...row, photos } : row))}
                      emptyLabel="Chưa có ảnh hạng mục"
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          <input className={field} placeholder="Yêu cầu" value={form.requirement} onChange={(event) => setForm({ ...form, requirement: event.target.value })} />
          <input className={field} placeholder="Đề xuất" value={form.proposal} onChange={(event) => setForm({ ...form, proposal: event.target.value })} />
          <input className={`${field} sm:col-span-2`} placeholder="Lưu ý" value={form.caution} onChange={(event) => setForm({ ...form, caution: event.target.value })} />
        </div>
      )}
      <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Đang mở…" : mode === "thuc_dia" ? "Giao thực địa" : "Tạo chi tiết dự án"}</button>
    </form>
  );
}

function PickedList({ rows, onRemove }: { rows: Picked[]; onRemove: (id: string) => void }) {
  if (!rows.length) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {rows.map((person) => (
        <li key={person.id} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-3 text-sm ring-1 ring-slate-200">
          {person.name}
          <button type="button" data-quiet className="font-semibold text-[#9A3412]" onClick={() => onRemove(person.id)}>Bỏ</button>
        </li>
      ))}
    </ul>
  );
}
