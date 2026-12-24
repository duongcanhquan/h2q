import { isVideoName, MEDIA_BYTES, uploadKind, VIDEO_SOURCE_BYTES } from "@/lib/media/kinds";

const MAX_EDGE = 1600;
const QUALITY = 0.72;
const VIDEO_EDGE = 720;
const VIDEO_SECONDS = 90;

export { isVideoName };

export async function compressImageFile(file: File, maxEdge = MAX_EDGE): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  if (typeof createImageBitmap !== "function") return file;
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.type === "image/jpeg" && file.size <= 700_000) {
    bitmap.close();
    return file;
  }
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return file;
  }
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
  if (!blob) return file;
  if (scale === 1 && blob.size >= file.size) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

function refuseLarge(file: File) {
  if (file.size > MEDIA_BYTES) throw new Error("Video sau khi nén vẫn lớn hơn 15 MB.");
  return file;
}

export async function compressVideoFile(file: File): Promise<File> {
  if (!file.type.startsWith("video/") && !isVideoName(file.name)) return file;
  if (file.size > VIDEO_SOURCE_BYTES) throw new Error("Video gốc lớn hơn 80 MB. Hãy cắt ngắn rồi đăng lại.");
  if (typeof document === "undefined" || typeof MediaRecorder === "undefined") return refuseLarge(file);
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "auto";
  video.playsInline = true;
  video.muted = true;
  video.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Không đọc được video."));
    });
    if (!Number.isFinite(video.duration) || video.duration <= 0) throw new Error("Không đọc được độ dài video.");
    if (video.duration > VIDEO_SECONDS) throw new Error("Video dài hơn 90 giây. Hãy cắt ngắn rồi đăng lại.");
    const scale = Math.min(1, VIDEO_EDGE / Math.max(video.videoWidth || 1, video.videoHeight || 1));
    const width = Math.max(2, Math.round((video.videoWidth * scale) / 2) * 2);
    const height = Math.max(2, Math.round((video.videoHeight * scale) / 2) * 2);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    const mime = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp8", "video/webm", "video/mp4"].find((item) => MediaRecorder.isTypeSupported(item));
    if (!context || !mime || !canvas.captureStream) return refuseLarge(file);
    const stream = canvas.captureStream(24);
    await video.play();
    const captured = (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.();
    for (const track of captured?.getAudioTracks() || []) stream.addTrack(track);
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 800_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });
    recorder.start(250);
    await new Promise<void>((resolve) => {
      const draw = () => {
        if (video.ended) {
          resolve();
          return;
        }
        context.drawImage(video, 0, 0, width, height);
        requestAnimationFrame(draw);
      };
      video.onended = () => resolve();
      draw();
    });
    if (recorder.state !== "inactive") recorder.stop();
    await stopped;
    video.pause();
    const type = mime.split(";")[0] || "video/webm";
    const ext = type.includes("mp4") ? "mp4" : "webm";
    const blob = new Blob(chunks, { type });
    if (!blob.size) return refuseLarge(file);
    if (blob.size >= file.size && scale === 1) return refuseLarge(file);
    const slim = new File([blob], file.name.replace(/\.[^.]+$/, "") + "." + ext, { type });
    if (slim.size > MEDIA_BYTES) throw new Error("Video sau khi nén vẫn lớn hơn 15 MB.");
    return slim;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function prepareMediaFile(file: File): Promise<File> {
  const kind = uploadKind(file.name, file.type);
  if (kind === "video") return compressVideoFile(file);
  if (kind === "image") return compressImageFile(file);
  throw new Error("Chỉ nhận ảnh hoặc video.");
}

export async function prepareDocumentFile(file: File): Promise<File> {
  const kind = uploadKind(file.name, file.type);
  if (!kind) throw new Error("Chỉ nhận ảnh, video, PDF hoặc Excel.");
  if (kind === "video") return compressVideoFile(file);
  if (kind === "image") {
    const slim = await compressImageFile(file);
    if (slim.size > MEDIA_BYTES) throw new Error("Ảnh sau khi nén vẫn lớn hơn 15 MB.");
    return slim;
  }
  if (file.size > MEDIA_BYTES) throw new Error("Tệp lớn hơn 15 MB.");
  return file;
}
