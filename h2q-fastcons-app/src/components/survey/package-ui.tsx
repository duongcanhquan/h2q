"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ApiError } from "@/lib/api/errors";

export type Staff = { id: string; full_name: string; email: string };
export type Viewer = { role: string; canQuote: boolean; manager: boolean };
export type Photo = { id: string; url: string; note: string };
export type Area = { id: string; name: string };
export type Finding = { id: string; areaId: string; title: string; detail: string; method: string; photos: Photo[] };
export type QuoteLine = { code: string; description: string; unit: string; qty: string; rate: string; findingId: string };
export type Pack = {
  viewer: Viewer;
  survey: { id: string; code: string; title: string; clientName: string; address: string; status: string; approach: string; decision: string; decisionNote: string; projectCode: string };
  areas: Area[];
  findings: Finding[];
  assignees: string[];
  people: { id: string; full_name: string }[];
  quote: { note: string; lines: { code: string; description: string; unit: string; qty: number; rate: number; amount: number; findingId: string }[]; total: number } | null;
  documents?: { id: string; title: string; file_url: string; kind: string; taken_on: string }[];
};

export const PACKAGE_STATUS: Record<string, string> = {
  mo: "Đang kiểm tra thực địa",
  da_gui: "Đã gửi kiểm tra",
  dang_bao_gia: "Đang báo giá",
  da_bao_gia: "Đã chốt báo giá",
  trien_khai: "Báo giá đã được chấp nhận",
  khong_lam: "Không làm",
};

export function packageStatusLabel(status: string, canQuote: boolean) {
  if (!canQuote && (status === "dang_bao_gia" || status === "da_bao_gia")) return "Đã gửi, quản lý đang xử lý";
  return PACKAGE_STATUS[status] || status;
}

export function packageNextStep(status: string, viewer: { canQuote: boolean; manager: boolean }, current: "inspect" | "quote" = "inspect", decision = "cho"): string {
  if (status === "mo") return "Ghi chú từng vấn đề, chụp ảnh hoặc chọn ảnh trong máy, ghi cách triển khai, rồi bấm Gửi kiểm tra. Màn này không có đơn giá.";
  if (status === "da_gui" && viewer.manager) return "Thực địa đã gửi. Đọc ảnh và ghi chú, rồi chuyển cho người được phân quyền báo giá, hoặc kết luận không làm.";
  if (status === "da_gui") return "Đã gửi. Quản lý thấy thông báo trên danh sách gói.";
  if (status === "dang_bao_gia" && viewer.canQuote && current === "quote") return "Bên trái là ảnh và ghi chú thực địa. Bên phải chia hạng mục, thêm bớt dòng, rồi nhập đơn giá.";
  if (status === "dang_bao_gia" && viewer.canQuote) return "Mở Báo giá của gói. Ảnh thực địa nằm cạnh khung giá.";
  if (status === "dang_bao_gia") return "Đã gửi quản lý. Phần giá không hiện với tài khoản này.";
  if (status === "da_bao_gia" && viewer.manager) return "Khách đồng ý thì bấm Xác nhận làm. Báo giá lúc đó được chấp nhận. Khách không nhận thì ghi lý do và hủy.";
  if (status === "da_bao_gia" && viewer.canQuote) return "Khung giá đã chốt, chỉ xem và tải Excel.";
  if (status === "da_bao_gia") return "Quản lý đang quyết định có triển khai công trình hay không.";
  if (status === "trien_khai") return "Báo giá đã được chấp nhận. Công trình đã mở. Không sửa báo giá nữa.";
  if (status === "khong_lam" && decision === "huy") return "Khách không nhận báo giá. Gói dừng, không triển khai.";
  if (status === "khong_lam") return "Gói đã kết luận không làm.";
  return "";
}

export async function sendSurvey(path: string, body: unknown) {
  const response = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { message?: string };
  if (!response.ok) throw new ApiError(data.message || "Không thực hiện được.", response.status);
  return data;
}

export function PackageBar({
  survey,
  viewer,
  current,
}: {
  survey: Pack["survey"];
  viewer: { canQuote: boolean; manager: boolean };
  current: "inspect" | "quote";
}) {
  const inspect = `/surveys/${survey.id}`;
  const quote = `/surveys/${survey.id}/quote`;
  return (
    <div className="space-y-3">
      <Link href="/surveys" className="text-sm font-semibold text-amber-700">Về danh sách thực địa</Link>
      <div>
        <h2 className="text-xl font-bold text-slate-900">{survey.code} · {survey.title}</h2>
        <p className="text-sm text-slate-600">{survey.clientName}{survey.address ? ` · ${survey.address}` : ""} · {packageStatusLabel(survey.status, viewer.canQuote)}</p>
      </div>
      <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm leading-6 text-slate-800">{packageNextStep(survey.status, viewer, current, survey.decision)}</p>
      {survey.decisionNote ? <p className="text-sm text-slate-700">{survey.decision === "huy" ? "Lý do dừng" : "Ghi chú kết luận"}: {survey.decisionNote}</p> : null}
      <nav className="flex flex-wrap gap-2" aria-label="Các phần của gói">
        <Link href={inspect} className={tabClass(current === "inspect")} aria-current={current === "inspect" ? "page" : undefined}>Kiểm tra thực địa</Link>
        {viewer.canQuote ? (
          <Link href={quote} className={tabClass(current === "quote")} aria-current={current === "quote" ? "page" : undefined}>Báo giá của gói</Link>
        ) : null}
        {survey.projectCode && viewer.manager ? (
          <Link href={`/manage/${encodeURIComponent(survey.projectCode)}`} className={tabClass(false)}>Công trình {survey.projectCode}</Link>
        ) : survey.projectCode ? (
          <span className={tabClass(false)}>Công trình {survey.projectCode}</span>
        ) : null}
      </nav>
    </div>
  );
}

function tabClass(on: boolean) {
  return `inline-flex min-h-12 items-center rounded-2xl px-4 text-sm font-semibold ${on ? "bg-slate-900 text-white" : "bg-white text-slate-900 ring-1 ring-slate-300"}`;
}

export function PeoplePicker({ staff, selected, onToggle, label }: { staff: Staff[]; selected: string[]; onToggle: (id: string) => void; label: string }) {
  const [query, setQuery] = useState("");
  const shown = staff.filter((person) => `${person.full_name || ""} ${person.email || ""}`.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi")));
  return (
    <fieldset className="space-y-2 md:col-span-2">
      <legend className="text-sm font-semibold text-slate-800">{label}</legend>
      <input className="field text-sm" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Gõ tên để tìm" aria-label={label} />
      {staff.length === 0 ? <p className="text-sm text-slate-500">Chưa có danh sách người.</p> : null}
      {staff.length > 0 && shown.length === 0 ? <p className="text-sm text-slate-500">Không có trong danh sách.</p> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        {shown.map((person) => (
          <label key={person.id} className="flex items-center gap-2 text-sm text-slate-800">
            <input type="checkbox" className="size-4" checked={selected.includes(person.id)} onChange={() => onToggle(person.id)} />
            <span>{person.full_name || person.email}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function DeployForm({ id, staff, busy, onRun, projectCode: existingCode = "" }: { id: string; staff: Staff[]; busy: boolean; onRun: (work: () => Promise<void>) => Promise<void>; projectCode?: string }) {
  const [projectCode, setProjectCode] = useState(existingCode);
  const [expectedStart, setExpectedStart] = useState("");
  const [expectedEnd, setExpectedEnd] = useState("");
  const [engineers, setEngineers] = useState<string[]>([]);
  const [gap, setGap] = useState("");
  function toggle(personId: string) {
    setEngineers((list) => (list.includes(personId) ? list.filter((item) => item !== personId) : [...list, personId]));
  }
  return (
    <form
      className="space-y-2"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (!projectCode.trim() && !existingCode) {
          setGap("Nhập mã công trình khi triển khai.");
          return;
        }
        if (engineers.length < 1) {
          setGap("Chọn ít nhất một người theo dõi công trình.");
          return;
        }
        setGap("");
        if (!window.confirm("Xác nhận làm? Báo giá được chấp nhận và không sửa nữa.")) return;
        void onRun(() => sendSurvey(`/api/surveys/${id}`, { action: "deploy", projectCode: projectCode || existingCode, engineers, expectedStart, expectedEnd }).then(() => undefined));
      }}
    >
      <p className="text-sm font-semibold text-slate-800">Xác nhận làm</p>
      <p className="text-sm text-slate-600">Bấm nút này là khách đã nhận báo giá. Báo giá được chấp nhận và không sửa nữa. Công trình đã mở lúc giao thực địa thì dùng lại mã cũ, rồi quản lý bấm Bắt đầu chạy khi đã đủ hạng mục và ngày.</p>
      {existingCode ? (
        <p className="text-sm font-semibold text-slate-800">Dùng lại công trình {existingCode}</p>
      ) : (
        <input className="field" placeholder="Mã công trình, ví dụ CT-15" value={projectCode} onChange={(e) => setProjectCode(e.target.value)} required />
      )}
      <label className="block space-y-1 text-sm text-slate-700">Ngày bắt đầu<input className="field" type="date" value={expectedStart} onChange={(e) => setExpectedStart(e.target.value)} /></label>
      <label className="block space-y-1 text-sm text-slate-700">Ngày kết thúc<input className="field" type="date" value={expectedEnd} onChange={(e) => setExpectedEnd(e.target.value)} /></label>
      <p className="text-sm text-slate-600">Chọn ít nhất một người theo dõi. Hạng mục và địa chỉ sang sổ công trình. Đơn giá không sang.</p>
      <PeoplePicker staff={staff} selected={engineers} onToggle={toggle} label="Kỹ sư theo dõi công trình" />
      {gap ? <p className="text-sm text-red-700">{gap}</p> : null}
      <button className="min-h-12 rounded-2xl bg-amber-500 px-4 text-sm font-semibold text-slate-950" disabled={busy}>Xác nhận làm</button>
    </form>
  );
}

export function RejectQuote({ id, busy, onRun, label = "Hủy báo giá", hint = "Nếu khách không nhận, ghi lý do" }: { id: string; busy: boolean; onRun: (work: () => Promise<void>) => Promise<void>; label?: string; hint?: string }) {
  const [note, setNote] = useState("");
  return (
    <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); if (!note.trim() || !window.confirm("Hủy báo giá này?")) return; void onRun(() => sendSurvey(`/api/surveys/${id}`, { action: "reject", note }).then(() => undefined)); }}>
      <label className="block space-y-1 text-sm text-slate-700">{hint}<textarea className="field min-h-20" value={note} onChange={(e) => setNote(e.target.value)} required /></label>
      <button className="min-h-12 rounded-2xl bg-white px-4 text-sm font-semibold text-rose-700 ring-1 ring-rose-200" disabled={busy}>{label}</button>
    </form>
  );
}
