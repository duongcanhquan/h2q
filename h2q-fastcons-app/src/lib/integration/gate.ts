import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

const hits = new Map<string, number[]>();

function sameSecret(given: string, expected: string) {
  const left = Buffer.from(given);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function allowRate(key: string) {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((at) => now - at < 60_000);
  if (recent.length >= 60) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function integrationDenied(request: Request) {
  const expected = process.env.INTEGRATION_API_KEY?.trim() || "";
  if (!expected) {
    return NextResponse.json({ error: "integration_not_configured", message: "Chưa cấu hình INTEGRATION_API_KEY." }, { status: 503 });
  }
  const header = request.headers.get("authorization") || "";
  const bearer = /^bearer\s+/i.test(header) ? header.replace(/^bearer\s+/i, "").trim() : "";
  const given = request.headers.get("x-api-key")?.trim() || bearer;
  if (!given || !sameSecret(given, expected)) {
    return NextResponse.json({ error: "unauthorized", message: "Sai token." }, { status: 401 });
  }
  const allow = process.env.INTEGRATION_ALLOW_IPS?.trim() || "";
  if (allow) {
    const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
    const list = allow.split(",").map((item) => item.trim()).filter(Boolean);
    if (!ip || !list.includes(ip)) {
      return NextResponse.json({ error: "forbidden", message: "IP không được phép." }, { status: 403 });
    }
  }
  if (!allowRate(given)) {
    return NextResponse.json({ error: "rate_limited", message: "Quá 60 lần trong một phút." }, { status: 429 });
  }
  return null;
}
