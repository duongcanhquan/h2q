"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { todayInHoChiMinh } from "@/lib/construction/rules";

type Project = { name: string; project_name?: string };
type Entry = {
  id: string;
  code: string;
  kind: "thu" | "chi" | "tam_ung" | "hoan_ung";
  counterparty: string;
  bookDate: string;
  voucherDate: string;
  description: string;
  amount: number;
  balance: number;
};
type Book = { name?: string; opening: number; openingOn: string; balance: number; entries: Entry[] };

const money = (value: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value || 0);

export function CashBoard({ initialBook = "" }: { initialBook?: string }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [book, setBook] = useState(initialBook || "van_phong");
  const [sheet, setSheet] = useState<Book | null>(null);
  const [admin, setAdmin] = useState(false);
  const [office, setOffice] = useState(false);
  const [kind, setKind] = useState<"thu" | "chi" | "tam_ung" | "hoan_ung">("thu");
  const [bookDate, setBookDate] = useState(todayInHoChiMinh());
  const [voucherDate, setVoucherDate] = useState(todayInHoChiMinh());
  const [description, setDescription] = useState("");
  const [person, setPerson] = useState("");
  const [toBook, setToBook] = useState("");
  const [amount, setAmount] = useState("");
  const [opening, setOpening] = useState("0");
  const [openingOn, setOpeningOn] = useState(todayInHoChiMinh());
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function load(next = book) {
    const [list, session] = await Promise.all([
      getJson("/api/projects?all=1&lite=1"),
      getJson("/api/auth/session"),
    ]);
    const projectsBody = (list.body || {}) as { message?: string; projects?: Project[] };
    if (!list.ok) throw new ApiError(projectsBody.message || "Không tải được công trình.", list.status);
    const who = (session.body || {}) as { app_role?: string; duties?: string[] };
    const duties = who.duties || [];
    const office = who.app_role === "admin" || duties.includes("ke_toan_truong");
    const canPost = office || duties.includes("ke_toan");
    setAdmin(canPost);
    setOffice(office);
    setProjects(projectsBody.projects || []);
    const chosen = next === "van_phong" && !office ? projectsBody.projects?.[0]?.name || "" : next;
    setBook(chosen);
    if (!chosen) {
      setSheet(null);
      return;
    }
    const res = await getJson(`/api/cash?book=${encodeURIComponent(chosen)}`, true);
    const body = (res.body || {}) as Book & { message?: string };
    if (!res.ok) throw new ApiError(body.message || "Không tải được sổ quỹ.", res.status);
    setSheet(body);
    setOpening(String(body.opening || 0));
    if (body.openingOn) setOpeningOn(body.openingOn);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      load()
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được sổ quỹ."))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function send(payload: Record<string, unknown>) {
    const action = String(payload.action || "");
    const ask = action === "opening" ? "Lưu tồn đầu này?" : action === "transfer" ? "Chuyển quỹ này?" : "Ghi phiếu này vào sổ?";
    if ((action === "entry" || action === "transfer") && !(Number(payload.amount) > 0)) {
      setError("Nhập số tiền lớn hơn 0.");
      return false;
    }
    if (!window.confirm(ask)) return false;
    setBusy(true);
    setError("");
    const res = await fetch("/api/cash", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ book, ...payload }),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    setBusy(false);
    if (!res.ok) {
      setError(data.message || "Không ghi được sổ quỹ.");
      return false;
    }
    invalidate("/api/cash");
    await load(book);
    return true;
  }

  async function onEntry(event: FormEvent) {
    event.preventDefault();
    const saved = await send({ action: "entry", kind, bookDate, voucherDate, description, counterparty: person, amount: Number(amount) });
    if (!saved) return;
    setDescription("");
    setAmount("");
  }

  return (
    <div className="space-y-4">
      <label className="block max-w-sm space-y-1 text-sm">
        <span className="font-medium text-slate-700">Quỹ</span>
        <select
          className="field"
          value={book}
          onChange={(event) => {
            const next = event.target.value;
            setBook(next);
            setError("");
            setLoading(true);
            load(next)
              .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được sổ quỹ."))
              .finally(() => setLoading(false));
          }}
        >
          {office ? <option value="van_phong">Quỹ văn phòng</option> : null}
          {projects.map((row) => (
            <option key={row.name} value={row.name}>
              {row.project_name || row.name}
            </option>
          ))}
        </select>
      </label>
      {error ? <ErrorBanner message={error} /> : null}
      {loading ? (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="size-4 animate-spin" /> Đang mở sổ…
        </p>
      ) : null}
      {sheet ? (
        <section className="rounded-2xl bg-[#0F172A] px-4 py-3 text-white">
          <p className="text-sm text-slate-300">{sheet.name}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">Tồn {money(sheet.balance)}</p>
        </section>
      ) : null}
      {admin && sheet && sheet.entries.length === 0 ? (
        <form
          className="grid gap-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200 sm:grid-cols-3"
          onSubmit={(event) => {
            event.preventDefault();
            void send({ action: "opening", openingBalance: Number(opening), openingOn });
          }}
        >
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Tồn đầu</span>
            <input className="field" inputMode="numeric" value={opening} onChange={(event) => setOpening(event.target.value)} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Ngày tồn đầu</span>
            <input className="field" type="date" value={openingOn} onChange={(event) => setOpeningOn(event.target.value)} />
          </label>
          <button disabled={busy} className="btn btn-secondary self-end">
            Lưu tồn đầu
          </button>
        </form>
      ) : null}
      {admin ? (
        <form onSubmit={(event) => void onEntry(event)} className="grid gap-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200 sm:grid-cols-2">
          <h2 className="text-sm font-bold text-slate-950 sm:col-span-2">Ghi phiếu</h2>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Loại phiếu</span>
            <select className="field" value={kind} onChange={(event) => setKind(event.target.value as "thu" | "chi" | "tam_ung" | "hoan_ung")}>
              <option value="thu">Phiếu thu</option>
              <option value="chi">Phiếu chi</option>
              <option value="tam_ung">Tạm ứng</option>
              <option value="hoan_ung">Hoàn ứng</option>
            </select>
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Số tiền</span>
            <input className="field" inputMode="numeric" required value={amount} onChange={(event) => setAmount(event.target.value)} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Ngày ghi sổ</span>
            <input className="field" type="date" required value={bookDate} onChange={(event) => setBookDate(event.target.value)} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Ngày chứng từ</span>
            <input className="field" type="date" required value={voucherDate} onChange={(event) => setVoucherDate(event.target.value)} />
          </label>
          <label className="block space-y-1 text-sm sm:col-span-2">
            <span className="font-medium text-slate-700">Người nộp hoặc người nhận</span>
            <input className="field" required value={person} onChange={(event) => setPerson(event.target.value)} />
          </label>
          <label className="block space-y-1 text-sm sm:col-span-2">
            <span className="font-medium text-slate-700">Diễn giải</span>
            <input className="field" required value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          <button disabled={busy} className="btn btn-primary sm:col-span-2">
            Ghi sổ
          </button>
        </form>
      ) : (
        <p className="text-sm text-slate-600">Chỉ kế toán ghi phiếu thu và phiếu chi.</p>
      )}
      {admin ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void send({
              action: "transfer",
              bookDate,
              amount: Number(data.get("amount") || 0),
              description: String(data.get("description") || "Chuyển quỹ"),
              toBook,
            });
          }}
          className="grid gap-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200 sm:grid-cols-2"
        >
          <p className="text-sm font-semibold text-slate-800 sm:col-span-2">Chuyển sang quỹ khác</p>
          <select className="field" required value={toBook} onChange={(event) => setToBook(event.target.value)}>
            <option value="">Quỹ nhận</option>
            {book === "van_phong" ? null : <option value="van_phong">Quỹ văn phòng</option>}
            {projects.filter((row) => row.name !== book).map((row) => (
              <option key={row.name} value={row.name}>{row.project_name || row.name}</option>
            ))}
          </select>
          <input className="field" name="amount" inputMode="numeric" required placeholder="Số tiền" />
          <input className="field sm:col-span-2" name="description" placeholder="Diễn giải" />
          <button disabled={busy} className="btn btn-secondary sm:col-span-2">Chuyển quỹ</button>
        </form>
      ) : null}
      <div className="phone-table overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-[#0F172A] text-left text-white">
            <tr>
              <th className="px-3 py-2">Ngày ghi sổ</th>
              <th className="px-3 py-2">Ngày chứng từ</th>
              <th className="px-3 py-2">Người</th>
              <th className="px-3 py-2">Số phiếu</th>
              <th className="px-3 py-2">Diễn giải</th>
              <th className="px-3 py-2 text-right">Thu</th>
              <th className="px-3 py-2 text-right">Chi</th>
              <th className="px-3 py-2 text-right">Tồn</th>
            </tr>
          </thead>
          <tbody className="list-rows">
            {(sheet?.entries || []).map((row) => (
              <tr key={row.id} className="border-t border-slate-100">
                <td className="px-3 py-2" data-label="Ngày ghi sổ">{row.bookDate}</td>
                <td className="px-3 py-2" data-label="Ngày chứng từ">{row.voucherDate}</td>
                <td className="px-3 py-2" data-label="Người">{row.counterparty}</td>
                <td className="px-3 py-2 font-semibold" data-label="Số phiếu">{row.code}</td>
                <td className="px-3 py-2" data-label="Diễn giải">{row.description}</td>
                <td className="px-3 py-2 text-right tabular-nums" data-label="Thu">{row.kind === "thu" || row.kind === "hoan_ung" ? money(row.amount) : ""}</td>
                <td className="px-3 py-2 text-right tabular-nums" data-label="Chi">{row.kind === "chi" || row.kind === "tam_ung" ? money(row.amount) : ""}</td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums" data-label="Tồn">{money(row.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
