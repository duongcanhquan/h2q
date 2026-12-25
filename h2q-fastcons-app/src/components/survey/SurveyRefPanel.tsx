"use client";

import { PhotoReview } from "@/components/media/PhotoReview";
import { fileOpenHref } from "@/lib/storage/href";
import { isPdfName } from "@/lib/media/kinds";
import type { Area, Finding } from "@/components/survey/package-ui";

export type SurveyDoc = { id: string; title: string; file_url: string; kind?: string };

export function SurveyRefPanel({
  finding,
  areas,
  documents,
  approach,
  openDoc,
  onOpenDoc,
  onClose,
}: {
  finding: Finding | null;
  areas: Area[];
  documents: SurveyDoc[];
  approach?: string;
  openDoc: string;
  onOpenDoc: (id: string) => void;
  onClose: () => void;
}) {
  const area = finding ? areas.find((item) => item.id === finding.areaId)?.name || "" : "";
  const reading = documents.find((file) => file.id === openDoc) || documents[0] || null;
  const href = reading ? fileOpenHref(reading.file_url) || reading.file_url : "";

  return (
    <aside className="space-y-3 rounded-2xl bg-white p-4 ring-2 ring-amber-400 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{finding ? area || "Khảo sát" : "Tài liệu công trình"}</p>
          <h3 className="text-base font-semibold text-slate-950">{finding?.title || "Chọn một vấn đề trên dòng BOQ"}</h3>
        </div>
        <button type="button" className="btn btn-secondary min-h-12 px-3 text-sm" onClick={onClose}>Đóng</button>
      </div>
      {finding ? (
        <div className="space-y-2 text-sm text-slate-800">
          {finding.detail ? <p>{finding.detail}</p> : <p className="text-slate-500">Chưa có mô tả.</p>}
          {finding.method ? <p>Cách xử lý: {finding.method}</p> : null}
          <PhotoReview compact photos={finding.photos.map((photo) => ({ ...photo, caption: photo.note || finding.title }))} />
        </div>
      ) : (
        <p className="text-sm text-slate-600">Bấm tên vấn đề dưới hạng mục để xem ảnh và ghi chú. Tài liệu vẫn mở được ở đây.</p>
      )}
      {approach ? <p className="text-sm text-slate-700">Cách triển khai chung: {approach}</p> : null}
      <div className="space-y-2 border-t border-slate-200 pt-3">
        <p className="text-sm font-semibold text-slate-900">Tài liệu</p>
        {documents.length === 0 ? <p className="text-sm text-slate-500">Chưa có file kỹ thuật trên công trình này.</p> : null}
        <ul className="space-y-1">
          {documents.map((file) => (
            <li key={file.id}>
              <button
                type="button"
                className={`flex min-h-11 w-full items-center rounded-xl px-2 text-left text-sm font-semibold ${reading?.id === file.id ? "bg-amber-50 text-amber-900" : "text-amber-800"}`}
                onClick={() => onOpenDoc(file.id)}
              >
                {file.title}
              </button>
            </li>
          ))}
        </ul>
        {reading && isPdfName(reading.file_url) ? (
          <iframe title={reading.title} src={href} className="h-72 w-full rounded-2xl bg-slate-50 ring-1 ring-slate-200" />
        ) : reading ? (
          <a className="btn btn-secondary min-h-12 w-full" href={href || undefined} target="_blank" rel="noreferrer">
            Mở {reading.title}
          </a>
        ) : null}
      </div>
    </aside>
  );
}
