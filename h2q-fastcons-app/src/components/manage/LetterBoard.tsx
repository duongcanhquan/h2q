"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { getJson, invalidate } from "@/lib/api/cache";
import { canManageOffice } from "@/lib/construction/duties";
import { fileOpenHref } from "@/lib/storage/href";
import { letterYear, todayInHoChiMinh } from "@/lib/construction/rules";
import { ChoiceButtons } from "@/components/ui/ChoiceButtons";
import { askConfirm } from "@/components/ui/ConfirmHost";

type Project = { name: string; project_name?: string };
type Letter = {
  id: string;
  label: string;
  arrivedOn: string | null;
  issuedOn: string | null;
  documentOn: string | null;
  sender: string | null;
  recipient: string | null;
  signer: string | null;
  summary: string;
  status?: string;
  dueOn?: string | null;
  assignee?: string;
  overdue?: boolean;
  copyCount: number | null;
  sentOn: string | null;
  note: string | null;
  fileUrl: string | null;
};

export function LetterBoard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [direction, setDirection] = useState<"den" | "di">("den");
  const [year, setYear] = useState(letterYear(todayInHoChiMinh()));
  const [rows, setRows] = useState<Letter[]>([]);
  const [admin, setAdmin] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [projectCode, setProjectCode] = useState("");

  async function load(nextDirection = direction, nextYear = year) {
    const [list, session, letters] = await Promise.all([
      getJson("/api/projects?all=1&lite=1"),
      getJson("/api/auth/session"),
      getJson(`/api/letters?direction=${nextDirection}&year=${nextYear}`, true),
    ]);
    const projectsBody = (list.body || {}) as { projects?: Project[] };
    setProjects(projectsBody.projects || []);
    const who = (session.body || {}) as { app_role?: string; duties?: string[] };
    setAdmin(canManageOffice(who.app_role || "", who.duties || []));
    const body = (letters.body || {}) as { message?: string; rows?: Letter[] };
    if (!letters.ok) throw new ApiError(body.message || "Không tải được sổ công văn.", letters.status);
    setRows(body.rows || []);
  }

  useEffect(() => {
    load()
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được sổ công văn."))
      .finally(() => setLoading(false));
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    let fileUrl = "";
    const file = form.get("file");
    if (file instanceof File && file.size > 0) {
      let slim = file;
      try {
        const { prepareDocumentFile } = await import("@/lib/media/compress");
        slim = await prepareDocumentFile(file);
      } catch (err) {
        setBusy(false);
        setError(err instanceof Error ? err.message : "Không nén được tệp.");
        return;
      }
      const upload = new FormData();
      upload.set("file", slim);
      upload.set("kind", "tep");
      upload.set("title", String(form.get("summary") || "Công văn"));
      const projectCode = String(form.get("projectCode") || "");
      if (projectCode) upload.set("project_code", projectCode);
      const stored = await fetch("/api/documents", { method: "POST", body: upload, credentials: "include" });
      const storedBody = (await stored.json().catch(() => ({}))) as { message?: string; file_url?: string };
      if (!stored.ok) {
        setBusy(false);
        setError(storedBody.message || "Không lưu được tệp.");
        return;
      }
      fileUrl = storedBody.file_url || "";
    }
    const res = await fetch("/api/letters", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        direction,
        on: form.get("on"),
        documentOn: form.get("documentOn"),
        symbol: form.get("symbol"),
        sender: form.get("sender"),
        recipient: form.get("recipient"),
        signer: form.get("signer"),
        summary: form.get("summary"),
        copyCount: form.get("copyCount"),
        sentOn: form.get("sentOn"),
        note: form.get("note"),
        dueOn: form.get("dueOn"),
        assignee: form.get("assignee"),
        replyTo: form.get("replyTo"),
        projectCode: form.get("projectCode"),
        fileUrl,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string; year?: number };
    setBusy(false);
    if (!res.ok) {
      setError(data.message || "Không ghi được sổ.");
      return;
    }
    event.currentTarget.reset();
    if (data.year && data.year !== year) setYear(data.year);
    invalidate("/api/letters");
    await load(direction, data.year || year);
  }

  function changeView(nextDirection: "den" | "di", nextYear: number) {
    setDirection(nextDirection);
    setYear(nextYear);
    setError("");
    setLoading(true);
    load(nextDirection, nextYear)
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được sổ công văn."))
      .finally(() => setLoading(false));
  }

  return (
    <div className="space-y-4">
      <div className="phone-actions flex flex-wrap gap-2">
        <button type="button" className={direction === "den" ? "btn btn-primary" : "btn btn-secondary"} onClick={() => changeView("den", year)}>
          Văn bản đến
        </button>
        <button type="button" className={direction === "di" ? "btn btn-primary" : "btn btn-secondary"} onClick={() => changeView("di", year)}>
          Văn bản đi
        </button>
        <label className="flex items-center gap-2 text-sm">
          <span className="font-medium text-slate-700">Năm</span>
          <input
            className="field w-28"
            inputMode="numeric"
            defaultValue={year}
            key={year}
            onBlur={(event) => changeView(direction, Number(event.target.value))}
          />
        </label>
      </div>
      {error ? <ErrorBanner message={error} /> : null}
      {loading ? (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="size-4 animate-spin" /> Đang mở sổ…
        </p>
      ) : null}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      {admin ? (
        <form key={direction} onSubmit={(event) => void onSubmit(event)} className="grid gap-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200 sm:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">{direction === "den" ? "Ngày đến" : "Ngày ban hành"}</span>
            <input className="field" type="date" name="on" required defaultValue={todayInHoChiMinh()} />
          </label>
          {direction === "den" ? (
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Ngày văn bản</span>
              <input className="field" type="date" name="documentOn" required />
            </label>
          ) : (
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Ký hiệu</span>
              <input className="field" name="symbol" required placeholder="H2Q-CV" />
            </label>
          )}
          {direction === "den" ? (
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Nơi gửi</span>
              <input className="field" name="sender" required />
            </label>
          ) : (
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Người ký</span>
              <input className="field" name="signer" required />
            </label>
          )}
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">{direction === "den" ? "Người nhận" : "Nơi nhận"}</span>
            <input className="field" name="recipient" required />
          </label>
          {direction === "den" ? (
            <>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700">Hạn xử lý</span>
                <input className="field" name="dueOn" type="date" />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-slate-700">Người xử lý</span>
                <input className="field" name="assignee" />
              </label>
            </>
          ) : null}
          {direction === "den" ? (
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Số, ký hiệu của nơi gửi</span>
              <input className="field" name="symbol" />
            </label>
          ) : (
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Số bản</span>
              <input className="field" name="copyCount" inputMode="numeric" defaultValue="1" required />
            </label>
          )}
          {direction === "di" ? (
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-slate-700">Ngày chuyển</span>
              <input className="field" type="date" name="sentOn" />
            </label>
          ) : null}
          <label className="block space-y-1 text-sm sm:col-span-2">
            <span className="font-medium text-slate-700">Trích yếu</span>
            <input className="field" name="summary" required />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Công trình</span>
            <ChoiceButtons label="Công trình" name="projectCode" value={projectCode} empty="Không gắn công trình" changeLabel="Đổi công trình" options={projects.map((row) => ({ id: row.name, label: row.project_name || row.name, hint: row.name }))} onChange={setProjectCode} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Tệp</span>
            <input className="field" type="file" name="file" accept="image/*,video/*,.pdf,.xls,.xlsx" />
          </label>
          <label className="block space-y-1 text-sm sm:col-span-2">
            <span className="font-medium text-slate-700">Ghi chú</span>
            <input className="field" name="note" />
          </label>
          <button disabled={busy} className="btn btn-primary sm:col-span-2">
            Vào sổ
          </button>
        </form>
      ) : (
        <p className="text-sm text-slate-600">Chỉ người quản lý hoặc giám đốc ghi sổ công văn.</p>
      )}
      <ul className="list-rows space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <p className="font-bold text-slate-900">{row.label}</p>
            <p className="text-sm text-slate-700">{row.summary}</p>
            {row.overdue ? <p className="mt-1 text-sm font-semibold text-red-700">Quá hạn xử lý</p> : null}
            {direction === "den" && row.status !== "da_xong" && admin ? (
              <button
                type="button"
                className="mt-2 text-sm font-medium text-blue-700"
                onClick={async () => { if (!(await askConfirm("Đánh dấu công văn này đã xong?"))) return; void fetch("/api/letters", {
                  method: "POST",
                  credentials: "include",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "progress", id: row.id, status: "da_xong", assignee: row.assignee || "", dueOn: row.dueOn || "" }),
                }).then(() => load(direction, year)); }}
              >
                Đánh dấu đã xong
              </button>
            ) : null}
            <p className="mt-1 text-sm text-slate-500">
              {direction === "den"
                ? `${row.arrivedOn || ""} · ${row.sender || ""} → ${row.recipient || ""}`
                : `${row.issuedOn || ""} · ${row.signer || ""} → ${row.recipient || ""} · ${row.copyCount || 0} bản`}
            </p>
            {fileOpenHref(row.fileUrl) ? (
              <a className="mt-2 inline-block text-sm font-medium text-blue-700" href={fileOpenHref(row.fileUrl)} target="_blank" rel="noreferrer">
                Mở tệp
              </a>
            ) : null}
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}
