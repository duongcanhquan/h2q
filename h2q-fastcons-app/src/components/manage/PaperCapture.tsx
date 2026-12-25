"use client";

import { Camera, FileUp, ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import { uploadPaperFile } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { fileOpenHref } from "@/lib/storage/href";

export function PaperCapture({
  folder = "cong-nhan",
  fileUrl,
  disabled,
  onUploaded,
}: {
  folder?: "cong-nhan" | "cong-trinh";
  fileUrl?: string;
  disabled?: boolean;
  onUploaded: (url: string) => void;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function take(list: FileList | null, input: HTMLInputElement | null) {
    const file = list?.[0];
    if (input) input.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const stored = await uploadPaperFile(file, folder);
      onUploaded(stored.file_url);
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : "Không lưu được tệp.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="phone-actions mt-2 flex flex-wrap items-center gap-2">
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => void take(event.target.files, event.target)} />
      <input ref={imageRef} type="file" accept="image/*" className="hidden" onChange={(event) => void take(event.target.files, event.target)} />
      <input ref={fileRef} type="file" accept="image/*,.pdf,application/pdf" className="hidden" onChange={(event) => void take(event.target.files, event.target)} />
      <button type="button" disabled={disabled || busy} className="btn btn-secondary inline-flex min-h-11 items-center gap-2" onClick={() => cameraRef.current?.click()}>
        <Camera size={16} aria-hidden /> Chụp ảnh
      </button>
      <button type="button" disabled={disabled || busy} className="btn btn-secondary inline-flex min-h-11 items-center gap-2" onClick={() => imageRef.current?.click()}>
        <ImagePlus size={16} aria-hidden /> Tải ảnh
      </button>
      <button type="button" disabled={disabled || busy} className="btn btn-secondary inline-flex min-h-11 items-center gap-2" onClick={() => fileRef.current?.click()}>
        <FileUp size={16} aria-hidden /> Tải file
      </button>
      {fileOpenHref(fileUrl) ? <a href={fileOpenHref(fileUrl)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#9A3412]">Xem</a> : <span className="text-sm text-slate-600">Chưa có ảnh</span>}
      {busy ? <span className="text-sm text-slate-600" role="status">Đang lưu…</span> : null}
      {error ? <span className="text-sm text-amber-900" role="alert">{error}</span> : null}
    </div>
  );
}
