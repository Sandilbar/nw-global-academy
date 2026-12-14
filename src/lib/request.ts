import "server-only";
import { headers } from "next/headers";

/** Best-effort client IP (Netlify sets x-nf-client-connection-ip). Never trust for authorization. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-nf-client-connection-ip") ||
    h.get("x-real-ip") ||
    (h.get("x-forwarded-for") || "").split(",")[0].trim() ||
    "unknown"
  );
}

export async function userAgent(): Promise<string> {
  return ((await headers()).get("user-agent") || "").slice(0, 300);
}

/** CSRF defence for Route Handlers that mutate state (Server Actions already verify Origin).
 *  Requires the Origin (or Referer) host to equal the request host. */
export function assertSameOrigin(req: Request): void {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const origin = req.headers.get("origin") || req.headers.get("referer");
  if (!host || !origin) throw new HttpError(403, "Origin tidak valid.");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new HttpError(403, "Origin tidak valid.");
  }
  if (originHost !== host) throw new HttpError(403, "Origin tidak valid.");
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function jsonError(e: unknown): Response {
  if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
  console.error(e);
  return Response.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
}
