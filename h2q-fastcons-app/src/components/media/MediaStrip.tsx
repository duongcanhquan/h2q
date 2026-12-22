"use client";

import { useEffect, useState } from "react";
import { isVideoName } from "@/lib/media/compress";
import { fileOpenHref } from "@/lib/storage/href";

export type MediaClip = { url: string; video?: boolean };

export function clipIsVideo(clip: MediaClip) {
  return Boolean(clip.video) || isVideoName(clip.url);
}

export function MediaStrip({ urls, title = "Ảnh và video" }: { urls: string[]; title?: string }) {
  const clips = urls.map((url) => ({ url: fileOpenHref(url) || url }));
  const [open, setOpen] = useState<number | null>(null);
  if (!clips.length) return null;
  return (
    <>
      <ul className="grid grid-cols-3 gap-2">
        {clips.map((clip, index) => (
          <li key={`${clip.url}-${index}`}>
            <button type="button" className="block w-full" aria-label={`Xem ${index + 1}`} onClick={() => setOpen(index)}>
              <MediaThumb clip={clip} />
            </button>
          </li>
        ))}
      </ul>
      {open != null ? <MediaStage clips={clips} index={open} title={title} onIndex={setOpen} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

export function MediaThumb({ clip }: { clip: MediaClip }) {
  if (clipIsVideo(clip)) {
    return <video src={clip.url} muted playsInline preload="metadata" className="aspect-square w-full rounded-xl bg-slate-900 object-cover" />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={clip.url} alt="" loading="lazy" decoding="async" className="aspect-square w-full rounded-xl object-cover" />
  );
}

export function MediaStage({
  clips,
  index,
  title,
  onIndex,
  onClose,
}: {
  clips: MediaClip[];
  index: number;
  title: string;
  onIndex: (index: number) => void;
  onClose: () => void;
}) {
  const clip = clips[index] || { url: "" };
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onIndex(Math.min(clips.length - 1, index + 1));
      if (event.key === "ArrowLeft") onIndex(Math.max(0, index - 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [clips.length, index, onClose, onIndex]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col gap-3" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between text-white">
          <p className="text-sm">{title} · {index + 1}/{clips.length}</p>
          <button type="button" className="min-h-11 px-3 text-sm font-semibold" onClick={onClose}>Đóng</button>
        </div>
        {clipIsVideo(clip) ? (
          <video key={clip.url} src={clip.url} controls autoPlay playsInline className="max-h-[78dvh] w-full rounded-2xl bg-black" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={clip.url} src={clip.url} alt="" className="max-h-[78dvh] w-full rounded-2xl object-contain" />
        )}
        {clips.length > 1 ? (
          <div className="flex justify-between">
            <button type="button" className="min-h-11 rounded-xl bg-white px-4 text-sm font-semibold text-slate-900 disabled:opacity-40" disabled={index === 0} onClick={() => onIndex(index - 1)}>Trước</button>
            <button type="button" className="min-h-11 rounded-xl bg-white px-4 text-sm font-semibold text-slate-900 disabled:opacity-40" disabled={index === clips.length - 1} onClick={() => onIndex(index + 1)}>Sau</button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
