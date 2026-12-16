"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api/errors";
import { getJson, invalidate, warm } from "@/lib/api/cache";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { packageStatusLabel, PeoplePicker, sendSurvey, type Staff, type Viewer } from "@/components/survey/package-ui";

type SurveyCard = { id: string; code: string; title: string; clientName: string; address: string; status: string };

export function SurveyBoard() {
  const router = useRouter();
  const [surveys, setSurveys] = useState<SurveyCard[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [viewer, setViewer] = useState<Viewer>({ role: "engineer", canQuote: false, manager: false });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ title: "", clientName: "", address: "", assignees: [] as string[] });

  useEffect(() => {
    const t = window.setTimeout(() => {
      getJson("/api/surveys")
        .then((response) => {
          const data = (response.body || {}) as { message?: string; surveys?: SurveyCard[]; staff?: Staff[]; viewer?: Viewer };
          if (!response.ok) throw new ApiError(data.message || "Không tải được danh sách.", response.status);
          setSurveys(data.surveys || []);
          setStaff(data.staff || []);
          if (data.viewer) setViewer(data.viewer);
        })
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "Không tải được danh sách."))
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const saved = (await sendSurvey("/api/surveys", draft)) as { id?: string };
      invalidate("/api/surveys");
      if (saved.id) router.push(`/surveys/${saved.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không mở được gói.");
      setBusy(false);
    }
  }

  function toggle(id: string) {
    setDraft((current) => ({
      ...current,
      assignees: current.assignees.includes(id) ? current.assignees.filter((item) => item !== id) : [...current.assignees, id],
    }));
  }

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner message={error} /> : null}
      <p className="text-sm leading-6 text-slate-600">
        {viewer.canQuote
          ? "Thực địa chỉ ghi chú và ảnh. Báo giá là cửa riêng, chỉ người được tích ô Báo giá cho khách mới thấy đơn giá."
          : "Ở đây chỉ ghi chú và chụp ảnh hiện trường. Không có đơn giá. Gửi xong thì quản lý nhận thông báo trên danh sách này."}
      </p>
      {viewer.manager && surveys.some((row) => row.status === "da_gui") ? (
        <div className="space-y-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-slate-800 ring-1 ring-amber-200">
          <p className="font-semibold">Có gói thực địa đã gửi, chờ xem và chuyển báo giá.</p>
          <ul className="list-rows space-y-1">
            {surveys.filter((row) => row.status === "da_gui").map((row) => (
              <li key={row.id}><Link className="font-semibold text-slate-900 underline" href={`/surveys/${row.id}`}>{row.code} · {row.title}</Link></li>
            ))}
          </ul>
        </div>
      ) : null}
      {viewer.manager ? (
        <button type="button" onClick={() => setCreating((value) => !value)} className="min-h-12 rounded-2xl bg-slate-900 px-4 text-base font-semibold text-white">
          Mở gói
        </button>
      ) : null}
      {creating ? (
        <form onSubmit={onCreate} className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 md:grid-cols-2">
          <input className="field" placeholder="Tên gói, ví dụ Nhà anh Minh" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required />
          <input className="field" placeholder="Khách hàng" value={draft.clientName} onChange={(e) => setDraft({ ...draft, clientName: e.target.value })} required />
          <input className="field" placeholder="Địa chỉ hiện trường" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
          <PeoplePicker staff={staff} selected={draft.assignees} onToggle={toggle} label="Giao kỹ sư kiểm tra thực địa" />
          <button className="min-h-12 rounded-2xl bg-amber-500 text-base font-semibold text-slate-950 md:col-span-2" disabled={busy}>Tạo gói</button>
        </form>
      ) : null}
      {loading ? (
        <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin" /> Đang tải các gói…</p>
      ) : (
        <ul className="list-rows grid gap-2 lg:grid-cols-2">
          {surveys.length === 0 ? <li className="text-sm text-slate-500">Chưa có gói nào.</li> : null}
          {surveys.map((row) => (
            <li key={row.id} className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
              <p className="font-semibold text-slate-900">{row.code} · {row.title}</p>
              <p className="text-sm text-slate-600">{row.clientName}{row.address ? ` · ${row.address}` : ""}</p>
              <p className="mt-1 text-xs font-semibold text-slate-700">{packageStatusLabel(row.status, viewer.canQuote)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/surveys/${row.id}`} onMouseEnter={() => warm(`/api/surveys/${row.id}?scope=field`)} onFocus={() => warm(`/api/surveys/${row.id}?scope=field`)} onTouchStart={() => warm(`/api/surveys/${row.id}?scope=field`)} className="inline-flex min-h-12 items-center rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white">
                  {row.status === "mo" ? "Ghi hiện trường" : row.status === "da_gui" && viewer.manager ? "Xem và chuyển" : "Xem thực địa"}
                </Link>
                {viewer.canQuote && ["dang_bao_gia", "da_bao_gia", "trien_khai"].includes(row.status) ? (
                  <Link href={`/surveys/${row.id}/quote`} className="inline-flex min-h-12 items-center rounded-2xl bg-white px-4 text-sm font-semibold text-slate-900 ring-1 ring-slate-300">Lập báo giá</Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
