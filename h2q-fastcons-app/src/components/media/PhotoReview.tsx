"use client";

import { Camera, ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api/errors";

export type ReviewPhoto = { id: string; url: string; note: string; caption?: string };

export function PhotoReview({
  photos,
  onDelete,
}: {
  photos: ReviewPhoto[];
  onDelete?: (id: string) => void;
}) {
  const [index, setIndex] = useState<number | null>(null);
  const current = index == null ? null : photos[index] || null;

  useEffect(() => {
    if (index == null) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setIndex(null);
      if (event.key === "ArrowRight") setIndex((value) => (value == null ? value : Math.min(photos.length - 1, value + 1)));
      if (event.key === "ArrowLeft") setIndex((value) => (value == null ? value : Math.max(0, value - 1)));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, photos.length]);

  if (!photos.length) return <p className="text-sm font-semibold text-rose-700">Chưa có ảnh</p>;

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {photos.map((photo, photoIndex) => (
          <li key={photo.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
            <button type="button" className="block w-full text-left" onClick={() => setIndex(photoIndex)}>
              <img src={photo.url} alt="" className="aspect-[4/3] w-full object-cover" />
              <span className="block px-3 py-2 text-sm leading-snug text-slate-800">{photo.note || photo.caption || "Chưa có ghi chú"}</span>
            </button>
            {onDelete ? (
              <button type="button" className="min-h-11 w-full px-3 text-left text-sm font-semibold text-rose-700" onClick={() => onDelete(photo.id)}>
                Xóa ảnh
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {current && index != null ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="Xem ảnh và ghi chú">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white lg:flex-row">
            <div className="relative flex min-h-56 flex-1 items-center justify-center bg-slate-900">
              <img src={current.url} alt="" className="max-h-[58vh] w-full object-contain lg:max-h-[80vh]" />
              <button type="button" className="absolute top-3 left-3 flex size-11 items-center justify-center rounded-full bg-white text-slate-900" aria-label="Đóng" onClick={() => setIndex(null)}>
                <X className="size-5" />
              </button>
              {photos.length > 1 ? (
                <div className="absolute right-3 bottom-3 left-3 flex justify-between">
                  <button type="button" className="flex size-11 items-center justify-center rounded-full bg-white text-slate-900 disabled:opacity-40" aria-label="Ảnh trước" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                    <ChevronLeft className="size-5" />
                  </button>
                  <button type="button" className="flex size-11 items-center justify-center rounded-full bg-white text-slate-900 disabled:opacity-40" aria-label="Ảnh sau" disabled={index === photos.length - 1} onClick={() => setIndex(index + 1)}>
                    <ChevronRight className="size-5" />
                  </button>
                </div>
              ) : null}
            </div>
            <aside className="w-full space-y-2 overflow-y-auto p-4 lg:w-80">
              <p className="text-sm font-semibold text-slate-500">Ảnh {index + 1} / {photos.length}</p>
              {current.caption ? <p className="text-sm font-semibold text-slate-700">{current.caption}</p> : null}
              <p className="text-base leading-relaxed text-slate-900">{current.note || "Chưa có ghi chú"}</p>
            </aside>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function PhotoCapture({
  note,
  onNote,
  busy,
  onFiles,
}: {
  note: string;
  onNote: (value: string) => void;
  busy: boolean;
  onFiles: (files: File[]) => Promise<void>;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);

  function take(list: FileList | null, input: HTMLInputElement | null) {
    const files = list ? Array.from(list) : [];
    if (input) input.value = "";
    if (!files.length) return;
    void onFiles(files);
  }

  return (
    <div className="space-y-3 rounded-2xl bg-slate-50 p-3">
      <label className="block space-y-1 text-sm text-slate-700">
        Ghi chú cho ảnh
        <textarea className="field min-h-20" value={note} onChange={(event) => onNote(event.target.value)} placeholder="Ảnh này đang cho thấy gì" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl bg-slate-900 text-sm font-semibold text-white disabled:opacity-50" disabled={busy} onClick={() => cameraRef.current?.click()}>
          <Camera className="size-5" />
          Chụp ảnh
        </button>
        <button type="button" className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl bg-white text-sm font-semibold text-slate-900 ring-1 ring-slate-300 disabled:opacity-50" disabled={busy} onClick={() => libraryRef.current?.click()}>
          <ImagePlus className="size-5" />
          Ảnh trong máy
        </button>
      </div>
      <p className="text-sm text-slate-600">Ảnh được thu nhỏ trước khi lưu. Có thể chọn nhiều ảnh cùng một ghi chú.</p>
      <input ref={cameraRef} className="hidden" type="file" accept="image/*" capture="environment" onChange={(event) => take(event.target.files, event.target)} />
      <input ref={libraryRef} className="hidden" type="file" accept="image/*" multiple onChange={(event) => take(event.target.files, event.target)} />
    </div>
  );
}

export async function prepareImage(file: File) {
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    throw new ApiError("Chỉ nhận file ảnh.", 400);
  }
  const { compressImageFile } = await import("@/lib/media/compress");
  return compressImageFile(file);
}
