"use client";

import { useEffect, useMemo, useState } from "react";
import { todayInHoChiMinh } from "@/lib/construction/rules";
import { getActiveProjects } from "@/lib/api/client";

type Worker = { id: string; full_name: string; role_title: string | null };
type Line = {
  id: string;
  work_date: string;
  worker_name: string;
  role_title: string;
  status: string;
  start_time: string;
  end_time: string;
  workedHours: number;
  overtimeHours: number;
  late: boolean;
  onTime: boolean;
  checked_at: string | null;
};
type Totals = { workedHours: number; overtimeHours: number; late: number; open: number; rows: number };

export function TimeBoard({ projectCode }: { projectCode: string }) {
  const today = todayInHoChiMinh();
  const [projects, setProjects] = useState<{ code: string; name: string }[]>([]);
  const [project, setProject] = useState(projectCode);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [rows, setRows] = useState<Line[]>([]);
  const [totals, setTotals] = useState<Totals>({ workedHours: 0, overtimeHours: 0, late: 0, open: 0, rows: 0 });
  const [canCheck, setCanCheck] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [absent, setAbsent] = useState(false);

  async function load(code = project, period = month) {
    const query = new URLSearchParams();
    if (code) query.set("project", code);
    if (period) query.set("month", period);
    const response = await fetch(`/api/attendance?${query}`, { credentials: "include" });
    const body = await response.json();
    if (!response.ok) {
      setMessage(body.message || "Không tải được chấm công.");
      return;
    }
    setRows(body.rows || []);
    setTotals(body.totals || { workedHours: 0, overtimeHours: 0, late: 0, open: 0, rows: 0 });
    setCanCheck(Boolean(body.canCheck));
    setWorkers(body.workers || []);
    setMessage("");
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void getActiveProjects().then((entry) => {
        const list = entry.projects.map((item) => ({ code: item.name, name: item.project_name }));
        if (projectCode && !list.some((item) => item.code === projectCode)) list.unshift({ code: projectCode, name: projectCode });
        setProjects(list);
      }).catch(() => undefined);
      void load(projectCode, today.slice(0, 7));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [projectCode, today]);

  const byPerson = useMemo(() => {
    const map = new Map<string, { name: string; hours: number; overtime: number; late: number }>();
    for (const row of rows) {
      const item = map.get(row.worker_name) || { name: row.worker_name, hours: 0, overtime: 0, late: 0 };
      item.hours += row.workedHours;
      item.overtime += row.overtimeHours;
      if (row.late) item.late += 1;
      map.set(row.worker_name, item);
    }
    return [...map.values()];
  }, [rows]);

  async function save(form: HTMLFormElement) {
    const data = new FormData(form);
    setBusy(true);
    const response = await fetch("/api/attendance", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        project_code: data.get("project_code"),
        worker_id: data.get("worker_id"),
        work_date: data.get("work_date"),
        start_time: data.get("start_time"),
        end_time: data.get("end_time"),
        status: absent ? "Vắng" : "Có mặt",
        note: data.get("note"),
      }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không lưu được.");
      return;
    }
    setProject(String(data.get("project_code") || ""));
    await load(String(data.get("project_code") || ""), month);
  }

  async function confirm(id: string) {
    setBusy(true);
    const response = await fetch("/api/attendance", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "check", id }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(body.message || "Không xác nhận được.");
      return;
    }
    await load();
  }

  return (
    <div className="space-y-3">
      {message ? <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{message}</p> : null}
      <div className="grid items-start gap-3 xl:grid-cols-2">
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Ghi giờ</h2>
        <p className="mt-1 text-sm text-slate-600">Ca chuẩn 07:30–17:00, trừ 90 phút nghỉ trưa, đủ 8 giờ. Vào sau 07:30 là muộn. Làm quá 8 giờ là tăng ca. Người thi công hoặc kiểm soát được vào công trình thì ghi. Người kiểm soát bấm Xác nhận để chốt.</p>
        <form className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(event) => { event.preventDefault(); void save(event.currentTarget); }}>
          <select name="project_code" required value={project} onChange={(event) => { setProject(event.target.value); void load(event.target.value, month); }} className="rounded-xl border border-slate-200 px-3 py-2">
            <option value="">Công trình</option>
            {projects.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}
          </select>
          <select name="worker_id" required className="rounded-xl border border-slate-200 px-3 py-2">
            <option value="">Kỹ sư hoặc công nhân</option>
            {workers.map((worker) => <option key={worker.id} value={worker.id}>{worker.full_name}{worker.role_title ? ` · ${worker.role_title}` : ""}</option>)}
          </select>
          <input name="work_date" type="date" required defaultValue={today} className="rounded-xl border border-slate-200 px-3 py-2" />
          <label className="text-sm text-slate-700">Giờ vào
            <input name="start_time" type="time" defaultValue="07:30" disabled={absent} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
          </label>
          <label className="text-sm text-slate-700">Giờ ra
            <input name="end_time" type="time" defaultValue="17:00" disabled={absent} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={absent} onChange={(event) => setAbsent(event.target.checked)} />
            Vắng
          </label>
          <input name="note" placeholder="Ghi chú" className="rounded-xl border border-slate-200 px-3 py-2 sm:col-span-2" />
          <button disabled={busy} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white">Ghi chấm công</button>
        </form>
        <p className="mt-2 text-sm text-slate-500">Người phải có trong danh sách nhân sự ở Điều hành đội. Kỹ sư gắn tài khoản đăng nhập thì chấm cùng cách với công nhân.</p>
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Tổng kết tháng</h2>
          <input type="month" value={month} onChange={(event) => { setMonth(event.target.value); void load(project, event.target.value); }} className="rounded-xl border border-slate-200 px-3 py-2" />
        </div>
        <p className="mt-2 text-sm text-slate-800">{totals.rows} dòng · {totals.workedHours} giờ · tăng ca {totals.overtimeHours} giờ · muộn {totals.late} · chưa xác nhận {totals.open}</p>
        <ul className="mt-2 space-y-1 text-sm text-slate-700">
          {byPerson.map((person) => (
            <li key={person.name}>{person.name}: {Math.round(person.hours * 10) / 10} giờ, tăng ca {Math.round(person.overtime * 10) / 10} giờ{person.late ? `, muộn ${person.late} lần` : ""}</li>
          ))}
        </ul>
      </section>
      </div>

      <section className="overflow-x-auto rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-slate-500">
            <tr><th className="py-2">Ngày</th><th>Người</th><th>Giờ</th><th>Kết quả</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-slate-100">
                <td className="py-2">{row.work_date}</td>
                <td>{row.worker_name}{row.role_title ? ` · ${row.role_title}` : ""}</td>
                <td>{row.status === "Vắng" ? "Vắng" : `${row.start_time}–${row.end_time}`}</td>
                <td>
                  {row.status === "Vắng" ? "Vắng" : row.late ? `Muộn · ${row.workedHours} giờ` : row.onTime ? `Đúng giờ · ${row.workedHours} giờ` : `${row.workedHours} giờ`}
                  {row.overtimeHours > 0 ? ` · tăng ca ${row.overtimeHours} giờ` : ""}
                  {row.checked_at ? " · đã xác nhận" : ""}
                </td>
                <td>
                  {canCheck && row.status !== "Vắng" && !row.checked_at ? (
                    <button type="button" disabled={busy} onClick={() => void confirm(row.id)} className="rounded-lg bg-slate-900 px-3 py-1 text-white">Xác nhận</button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
