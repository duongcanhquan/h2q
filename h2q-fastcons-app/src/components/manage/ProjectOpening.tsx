"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ApiError } from "@/lib/api/errors";
import { getJson, invalidate } from "@/lib/api/cache";

type Head = { id: string; title: string; detail: string; requirement: string; proposal: string; caution: string };
type Opening = {
  phase: { code: string; label: string };
  gate: string;
  requirement: string;
  proposal: string;
  caution: string;
  heads: Head[];
  survey: { id: string; code: string; status: string } | null;
  photos?: { title: string; file_url: string }[];
};

const field = "field text-sm";

export function ProjectOpening({ code }: { code: string }) {
  const [data, setData] = useState<Opening | null>(null);
  const [error, setError] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [head, setHead] = useState({ title: "", detail: "", requirement: "", proposal: "", caution: "" });
  const [saving, setSaving] = useState(false);

  async function reload(force = false) {
    const response = await getJson(`/api/projects/${encodeURIComponent(code)}/opening`, force);
    const body = (response.body || {}) as Opening & { message?: string };
    if (!response.ok) throw new ApiError(body.message || "Không tải được phần mở dự án.", response.status);
    setData(body);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      reload().catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được phần mở dự án."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [code]);

  async function post(body: Record<string, unknown>) {
    const ask = body.action === "validate" ? "Xác nhận để triển khai công trình này?" : "Thêm đầu mục này?";
    if (!String(body.title || "").trim() && body.action === "head") return;
    if (!window.confirm(ask)) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(code)}/opening`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new ApiError(payload.message || "Không lưu được.", response.status);
      invalidate(`/api/projects/${encodeURIComponent(code)}/opening`);
      await reload(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không lưu được.");
    } finally {
      setSaving(false);
    }
  }

  async function onHead(event: FormEvent) {
    event.preventDefault();
    await post({ action: "head", ...head });
    setHead({ title: "", detail: "", requirement: "", proposal: "", caution: "" });
  }

  async function onPhoto(file: File) {
    if (!window.confirm("Lưu ảnh hiện trạng này?")) return;
    const form = new FormData();
    form.set("file", file);
    form.set("kind", "hien_trang");
    form.set("title", file.name || "Ảnh hiện trạng");
    form.set("project_code", code);
    form.set("note", "Ảnh hiện trạng khi mở dự án");
    const response = await fetch("/api/documents", { method: "POST", credentials: "include", body: form });
    const payload = (await response.json().catch(() => ({}))) as { message?: string };
    if (!response.ok) setError(payload.message || "Không lưu được ảnh.");
  }

  if (!data && !error) return null;
  const waiting = data && data.gate !== "da_valid";

  return (
    <section className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      {data ? (
        <p className="inline-flex min-h-11 items-center rounded-2xl bg-[#FFF7ED] px-3 text-sm font-semibold text-[#9A3412]">
          {data.phase.label}
          {data.phase.code === "sap_bat_dau" ? ". Chưa tới ngày bắt đầu triển khai." : ""}
        </p>
      ) : null}
      {error ? <p className="text-sm text-amber-800">{error}</p> : null}
      {data?.survey ? (
        <p className="text-sm text-slate-700">
          Gói thực địa <b>{data.survey.code}</b>.{" "}
          <Link href={`/surveys/${data.survey.id}`} className="font-semibold text-[#9A3412]">Mở ghi chú và ảnh của kỹ sư</Link>
        </p>
      ) : null}
      {data?.requirement || data?.proposal || data?.caution ? (
        <div className="grid gap-3 md:grid-cols-3">
          <Note title="Yêu cầu" text={data.requirement} />
          <Note title="Đề xuất triển khai" text={data.proposal} />
          <Note title="Lưu ý" text={data.caution} />
        </div>
      ) : null}
      {data?.heads.length ? (
        <ul className="grid gap-2 lg:grid-cols-2">
          {data.heads.map((item) => (
            <li key={item.id} className="rounded-xl bg-slate-50 px-3 py-2">
              <p className="font-semibold text-slate-950">{item.title}</p>
              <p className="text-sm text-slate-600">{[item.detail, item.requirement, item.proposal, item.caution].filter(Boolean).join(" · ")}</p>
              {(data.photos || []).filter((photo) => photo.title === item.title).length ? (
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(data.photos || []).filter((photo) => photo.title === item.title).map((photo) => (
                    <a key={photo.file_url} href={photo.file_url} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.file_url} alt="" loading="lazy" decoding="async" className="aspect-square w-full rounded-lg object-cover" />
                    </a>
                  ))}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <form onSubmit={onHead} className="grid gap-2 md:grid-cols-2">
        <input className={field} placeholder="Đầu mục công việc" value={head.title} onChange={(event) => setHead({ ...head, title: event.target.value })} required />
        <input className={field} placeholder="Thông tin công việc" value={head.detail} onChange={(event) => setHead({ ...head, detail: event.target.value })} />
        <input className={field} placeholder="Yêu cầu" value={head.requirement} onChange={(event) => setHead({ ...head, requirement: event.target.value })} />
        <input className={field} placeholder="Đề xuất" value={head.proposal} onChange={(event) => setHead({ ...head, proposal: event.target.value })} />
        <input className={field} placeholder="Lưu ý" value={head.caution} onChange={(event) => setHead({ ...head, caution: event.target.value })} />
        <button className="btn btn-primary text-sm" disabled={saving}>Thêm đầu mục</button>
      </form>
      <label className="block text-sm font-medium text-slate-800">
        Ảnh hiện trạng
        <input className="mt-1 block text-sm" type="file" accept="image/*" onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void onPhoto(file);
        }} />
      </label>
      {waiting ? (
        <form className="grid gap-2 md:grid-cols-3" onSubmit={(event) => { event.preventDefault(); void post({ action: "validate", expected_start_date: start, expected_end_date: end }); }}>
          <label className="text-xs text-slate-500">Ngày bắt đầu triển khai
            <input className={field} type="date" value={start} onChange={(event) => setStart(event.target.value)} required />
          </label>
          <label className="text-xs text-slate-500">Ngày kết thúc
            <input className={field} type="date" value={end} onChange={(event) => setEnd(event.target.value)} />
          </label>
          <button className="btn btn-primary self-end text-sm" disabled={saving}>Xác nhận để triển khai</button>
        </form>
      ) : null}
    </section>
  );
}

function Note({ title, text }: { title: string; text: string }) {
  if (!text) return null;
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
      <p className="mt-1 text-sm text-slate-800">{text}</p>
    </div>
  );
}
