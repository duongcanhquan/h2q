"use client";

import { Camera, ImagePlus, Trash2, UploadCloud } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { uploadSitePhoto } from "@/lib/api/client";
import { Spinner } from "@/components/ui/Spinner";
import { ApiError } from "@/lib/api/errors";
import { Card, CardContent } from "@/components/ui/card";
import { MediaStage, MediaThumb, type MediaClip } from "@/components/media/MediaStrip";
import { askConfirm } from "@/components/ui/ConfirmHost";

export type PhotoItem = {
  id: string;
  fileName: string;
  previewUrl: string;
  remoteUrl?: string;
  video?: boolean;
  uploading?: boolean;
  error?: string;
};

/**
 * Chụp / chọn ảnh → preview ngay → lưu lên Supabase Storage.
 */
export function PhotoCapture({
  value,
  onChange,
  emptyLabel = "Chưa có ảnh",
  compact = false,
}: {
  value: PhotoItem[];
  onChange: (next: PhotoItem[]) => void;
  emptyLabel?: string;
  compact?: boolean;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef(value);
  const [globalError, setGlobalError] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  async function handleFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    setGlobalError("");
    const files = Array.from(fileList);

    const starters: PhotoItem[] = files.map((file) => ({
      id: `${file.name}-${file.size}-${crypto.randomUUID()}`,
      fileName: file.name,
      previewUrl: "",
      video: file.type.startsWith("video/"),
      uploading: true,
    }));
    valueRef.current = [...valueRef.current, ...starters];
    onChange(valueRef.current);

    function patch(id: string, next: Partial<PhotoItem>) {
      valueRef.current = valueRef.current.map((item) => (item.id === id ? { ...item, ...next } : item));
      onChange(valueRef.current);
    }

    let cursor = 0;
    async function take() {
      const index = cursor;
      cursor += 1;
      if (index >= files.length) return;
      const file = files[index]!;
      const stub = starters[index]!;
      try {
        const { prepareMediaFile } = await import("@/lib/media/compress");
        const slim = await prepareMediaFile(file);
        patch(stub.id, { previewUrl: URL.createObjectURL(slim), fileName: slim.name, video: slim.type.startsWith("video/") });
        const res = await uploadSitePhoto(slim);
        patch(stub.id, { uploading: false, remoteUrl: res.file_url });
      } catch (err) {
        const message = err instanceof ApiError || err instanceof Error ? err.message : "Tải ảnh thất bại";
        patch(stub.id, { uploading: false, error: message });
        setGlobalError(message);
      }
      await take();
    }
    await Promise.all(Array.from({ length: Math.min(2, files.length) }, () => take()));

    if (cameraRef.current) cameraRef.current.value = "";
    if (galleryRef.current) galleryRef.current.value = "";
  }

  async function remove(id: string) {
    if (!(await askConfirm("Bỏ ảnh này?"))) return;
    const target = value.find((p) => p.id === id);
    if (target?.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(target.previewUrl);
    onChange(value.filter((p) => p.id !== id));
  }

  if (compact) {
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" data-quiet className="min-h-11 rounded-xl bg-slate-900 text-sm font-semibold text-white" onClick={() => cameraRef.current?.click()}>Chụp ảnh</button>
          <button type="button" data-quiet className="min-h-11 rounded-xl bg-white text-sm font-semibold text-slate-800 ring-1 ring-slate-300" onClick={() => galleryRef.current?.click()}>Ảnh hoặc video</button>
        </div>
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => void handleFiles(event.target.files)} />
        <input ref={galleryRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(event) => void handleFiles(event.target.files)} />
        {globalError ? <p className="text-sm text-red-600">{globalError}</p> : null}
        {value.length === 0 ? <p className="text-sm text-slate-500">{emptyLabel}</p> : (
          <ul className="grid grid-cols-3 gap-2">
            {value.map((photo) => {
              const src = photo.previewUrl || photo.remoteUrl || "";
              return (
                <li key={photo.id} className="relative">
                  {src ? (
                    <button type="button" className="block w-full" aria-label="Xem lớn" onClick={() => setOpen(clipIndex(value, photo))}>
                      <MediaThumb clip={{ url: src, video: photo.video }} />
                    </button>
                  ) : <div className="aspect-square rounded-xl bg-slate-200" />}
                  {photo.uploading ? <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/45 text-xs font-semibold text-white">Đang lưu</span> : null}
                  <button type="button" data-quiet className="absolute right-1 top-1 size-11 rounded-full bg-black/65 text-sm font-semibold text-white" aria-label="Bỏ ảnh" onClick={() => remove(photo.id)}>×</button>
                </li>
              );
            })}
          </ul>
        )}
        {open != null ? <MediaStage clips={clipsOf(value)} index={open} title="Ảnh và video của ngày" onIndex={setOpen} onClose={() => setOpen(null)} /> : null}
      </div>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-3 pt-4">
        <p className="text-sm font-medium text-slate-800">Chụp ảnh / Tải ảnh lên</p>
        <p className="text-xs text-slate-500">
          Ảnh được lưu ngay khi chọn. Nút xóa chỉ gỡ ảnh khỏi phiếu này.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-slate-900 px-2 text-sm font-semibold text-white active:scale-[0.98]"
          >
            <Camera className="size-6" />
            Chụp ảnh
          </button>
          <button
            type="button"
            onClick={() => galleryRef.current?.click()}
            className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-white px-2 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 active:scale-[0.98]"
          >
            <ImagePlus className="size-6" />
            Ảnh hoặc video
          </button>
        </div>

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />

        {globalError ? <p className="text-sm text-red-600">{globalError}</p> : null}

        {value.length === 0 ? (
          <div className="flex min-h-28 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-slate-500">
            <UploadCloud className="mb-2 size-8 opacity-60" />
            <p className="text-sm">{emptyLabel}</p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3">
            {value.map((photo) => (
              <li
                key={photo.id}
                className="relative overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {photo.previewUrl || photo.remoteUrl ? (
                  <button type="button" className="block w-full" aria-label="Xem lớn" onClick={() => setOpen(clipIndex(value, photo))}>
                    <MediaThumb clip={{ url: photo.previewUrl || photo.remoteUrl || "", video: photo.video }} />
                  </button>
                ) : (
                  <div className="aspect-square w-full bg-slate-200" />
                )}
                {photo.uploading ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45 text-white">
                    <Spinner className="size-7 border-white" />
                    <span className="text-xs font-medium">Đang lưu…</span>
                  </div>
                ) : null}
                {photo.remoteUrl ? (
                  <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white">
                    <UploadCloud className="size-3" /> Đã lưu
                  </span>
                ) : null}
                {photo.error ? (
                  <span className="absolute inset-x-0 bottom-0 bg-red-600/90 px-2 py-1 text-[10px] text-white">
                    {photo.error}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => remove(photo.id)}
                  className="absolute right-2 top-2 inline-flex size-11 items-center justify-center rounded-full bg-black/65 text-white"
                  aria-label="Xóa ảnh"
                >
                  <Trash2 className="size-5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {open != null ? <MediaStage clips={clipsOf(value)} index={open} title="Ảnh và video" onIndex={setOpen} onClose={() => setOpen(null)} /> : null}
      </CardContent>
    </Card>
  );
}

function clipsOf(items: PhotoItem[]): MediaClip[] {
  return items.map((item) => ({ url: item.previewUrl || item.remoteUrl || "", video: item.video })).filter((item) => item.url);
}

function clipIndex(items: PhotoItem[], photo: PhotoItem) {
  const url = photo.previewUrl || photo.remoteUrl || "";
  const at = clipsOf(items).findIndex((item) => item.url === url);
  return at < 0 ? 0 : at;
}
