import "server-only";

/** Build a file response with HTTP Range support (audio/video seeking) and safe headers. */
export function fileResponse(
  req: Request,
  data: Buffer,
  opts: { mime: string; filename: string; download: boolean; cache: "public" | "private" },
): Response {
  const headers = new Headers({
    "Content-Type": opts.mime,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${opts.download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(opts.filename)}`,
    "Cache-Control": opts.cache === "public" ? "public, max-age=86400" : "private, no-store",
    // documents are rendered in a locked-down context if opened directly
    "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; sandbox",
  });
  const total = data.length;
  const range = req.headers.get("range");
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (m) {
      let start = m[1] ? parseInt(m[1], 10) : NaN;
      let end = m[2] ? parseInt(m[2], 10) : total - 1;
      if (isNaN(start)) {
        start = Math.max(0, total - end);
        end = total - 1;
      }
      if (start >= total || start > end) {
        headers.set("Content-Range", `bytes */${total}`);
        return new Response(null, { status: 416, headers });
      }
      end = Math.min(end, total - 1);
      headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
      headers.set("Content-Length", String(end - start + 1));
      return new Response(new Uint8Array(data.subarray(start, end + 1)), { status: 206, headers });
    }
  }
  headers.set("Content-Length", String(total));
  return new Response(new Uint8Array(data), { status: 200, headers });
}
