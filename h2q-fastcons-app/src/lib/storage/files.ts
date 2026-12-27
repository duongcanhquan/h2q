import { createHash, createHmac } from "crypto";
import { shrinkImage } from "@/lib/media/shrink";
import { createSupabaseServer, verifySession } from "@/lib/supabase/server";

const FOLDERS = ["vat-lieu", "cong-nhan", "cong-trinh", "tien-do", "hoa-don", "tep", "hien-truong", "dai-dien", "khao-gia", "cham-cong"] as const;
export type FileFolder = (typeof FOLDERS)[number];

export function fileFolder(value: string | null | undefined): FileFolder {
  return FOLDERS.includes(value as FileFolder) ? (value as FileFolder) : "tep";
}

function hmac(key: Buffer | string, data: string) {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256(data: Buffer | string) {
  return createHash("sha256").update(data).digest("hex");
}

function encodeKey(key: string) {
  return key.split("/").map((part) => encodeURIComponent(part)).join("/");
}

async function putR2(key: string, bytes: Uint8Array, contentType: string) {
  const account = process.env.R2_ACCOUNT_ID?.trim();
  const access = process.env.R2_ACCESS_KEY_ID?.trim();
  const secret = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET?.trim();
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, "");
  if (!account || !access || !secret || !bucket || !publicUrl) return null;

  const host = `${account}.r2.cloudflarestorage.com`;
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payload = sha256(Buffer.from(bytes));
  const canonicalUri = `/${bucket}/${encodeKey(key)}`;
  const cache = "public, max-age=31536000, immutable";
  const canonicalHeaders = `cache-control:${cache}\ncontent-type:${contentType}\nhost:${host}\nx-amz-content-sha256:${payload}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = "cache-control;content-type;host;x-amz-content-sha256;x-amz-date";
  const canonical = `PUT\n${canonicalUri}\n\n${canonicalHeaders}\n${signedHeaders}\n${payload}`;
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${sha256(canonical)}`;
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${secret}`, dateStamp), "auto"), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(stringToSign, "utf8").digest("hex");
  const authorization = `AWS4-HMAC-SHA256 Credential=${access}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const response = await fetch(`https://${host}${canonicalUri}`, {
    method: "PUT",
    headers: {
      "cache-control": cache,
      "content-type": contentType,
      "x-amz-content-sha256": payload,
      "x-amz-date": amzDate,
      authorization,
    },
    body: Buffer.from(bytes),
  });
  if (!response.ok) {
    throw new Error(`R2 từ chối tệp (${response.status}).`);
  }
  return { url: `${publicUrl}/${encodeKey(key)}`, key, store: "r2" as const };
}

export async function storeFile(folder: FileFolder, fileName: string, bytes: Uint8Array, contentType: string, maxEdge = 1600) {
  const slim = await shrinkImage(bytes, fileName, contentType || "application/octet-stream", maxEdge);
  const safe = slim.name.replace(/[^\w.\-]+/g, "_").slice(-80) || "tep";
  const supabase = await createSupabaseServer();
  const session = await verifySession(supabase);
  if (!session?.id) throw new Error("Phiên đăng nhập đã hết.");
  const owner = session.id;
  const key = `${owner}/${folder}/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}-${safe}`;
  const remote = await putR2(key, slim.bytes, slim.type);
  if (remote && folder === "cham-cong") return { url: `/api/files?key=${encodeURIComponent(key)}`, key, store: "r2" as const };
  if (remote) return remote;
  const uploaded = await supabase.storage.from("site-photos").upload(key, slim.bytes, {
    contentType: slim.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploaded.error) throw new Error(uploaded.error.message);
  return { url: `/api/files?key=${encodeURIComponent(key)}`, key, store: "supabase" as const };
}

function r2Env() {
  const account = process.env.R2_ACCOUNT_ID?.trim();
  const access = process.env.R2_ACCESS_KEY_ID?.trim();
  const secret = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET?.trim();
  if (!account || !access || !secret || !bucket) return null;
  return { account, access, secret, bucket };
}

async function deleteR2(key: string) {
  const env = r2Env();
  if (!env) return;
  const host = `${env.account}.r2.cloudflarestorage.com`;
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payload = sha256("");
  const canonicalUri = `/${env.bucket}/${encodeKey(key)}`;
  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payload}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonical = `DELETE\n${canonicalUri}\n\n${canonicalHeaders}\n${signedHeaders}\n${payload}`;
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${sha256(canonical)}`;
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${env.secret}`, dateStamp), "auto"), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(stringToSign, "utf8").digest("hex");
  const response = await fetch(`https://${host}${canonicalUri}`, {
    method: "DELETE",
    headers: {
      authorization: `AWS4-HMAC-SHA256 Credential=${env.access}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
      "x-amz-content-sha256": payload,
      "x-amz-date": amzDate,
    },
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`R2 không xóa được tệp (${response.status}).`);
  }
}

export function storedKeyFromUrl(url: string) {
  const raw = url.trim();
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, "");
  if (publicUrl && raw.startsWith(`${publicUrl}/`)) {
    return decodeURIComponent(raw.slice(publicUrl.length + 1).split("?")[0] || "");
  }
  const markers = ["/object/public/site-photos/", "/object/sign/site-photos/", "/object/authenticated/site-photos/"];
  for (const marker of markers) {
    const at = raw.indexOf(marker);
    if (at >= 0) return decodeURIComponent(raw.slice(at + marker.length).split("?")[0] || "");
  }
  if (raw.startsWith("/api/files?key=")) return decodeURIComponent(raw.slice("/api/files?key=".length).split("&")[0] || "");
  return "";
}

async function getR2(key: string) {
  const env = r2Env();
  if (!env) return null;
  const host = `${env.account}.r2.cloudflarestorage.com`;
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payload = sha256("");
  const canonicalUri = `/${env.bucket}/${encodeKey(key)}`;
  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payload}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonical = `GET\n${canonicalUri}\n\n${canonicalHeaders}\n${signedHeaders}\n${payload}`;
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${sha256(canonical)}`;
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${env.secret}`, dateStamp), "auto"), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(stringToSign, "utf8").digest("hex");
  const response = await fetch(`https://${host}${canonicalUri}`, {
    method: "GET",
    headers: {
      authorization: `AWS4-HMAC-SHA256 Credential=${env.access}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
      "x-amz-content-sha256": payload,
      "x-amz-date": amzDate,
    },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`R2 không mở được tệp (${response.status}).`);
  return {
    bytes: new Uint8Array(await response.arrayBuffer()),
    type: response.headers.get("content-type") || "application/octet-stream",
  };
}

export async function readStoredFile(key: string) {
  const trimmed = key.trim();
  if (!trimmed) return null;
  const supabase = await createSupabaseServer();
  const downloaded = await supabase.storage.from("site-photos").download(trimmed);
  if (!downloaded.error && downloaded.data) {
    return {
      bytes: new Uint8Array(await downloaded.data.arrayBuffer()),
      type: downloaded.data.type || "application/octet-stream",
    };
  }
  return getR2(trimmed);
}

export async function removeStoredFile(key: string) {
  const trimmed = key.trim();
  if (!trimmed) return;
  await deleteR2(trimmed);
  const supabase = await createSupabaseServer();
  const gone = await supabase.storage.from("site-photos").remove([trimmed]);
  if (gone.error && !/not found|does not exist/i.test(gone.error.message)) {
    throw new Error(gone.error.message);
  }
}
