import { Download, ExternalLink, FileText, Link2 } from "lucide-react";
import { toEmbedUrl, safeUrl } from "@/lib/sanitize";
import { LazyPdf } from "./lazy-pdf";

export type ResourceItem = { id: string; type: string; title: string; description: string | null; assetId: string | null; url: string | null; allowDownload: boolean; mime: string | null; fileName: string | null };

export function ResourceView({ r }: { r: ResourceItem }) {
  const file = r.assetId ? `/api/files/${r.assetId}` : null;
  const ext = safeUrl(r.url);
  const head = (
    <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="font-semibold text-navy-900">{r.title}</h3>
        {r.description && <p className="text-sm text-muted">{r.description}</p>}
      </div>
      {file && r.allowDownload && (
        <a href={`${file}?download=1`} className="inline-flex h-9 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-medium text-navy-800 hover:border-navy-800"><Download className="size-4" />Unduh</a>
      )}
    </div>
  );
  let body: React.ReactNode = null;
  if (file && (r.type === "pdf" || r.type === "worksheet") && r.mime === "application/pdf") body = <LazyPdf url={file} />;
  else if (file && r.type === "image") body = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={file} alt={r.title} className="max-h-[70vh] rounded-2xl border border-line" />
  );
  else if (file && r.type === "video") body = <video src={file} controls controlsList={r.allowDownload ? undefined : "nodownload"} preload="metadata" className="w-full rounded-2xl bg-black" />;
  else if (file && r.type === "audio") body = <audio src={file} controls controlsList={r.allowDownload ? undefined : "nodownload"} preload="metadata" className="w-full" />;
  else if ((r.type === "video" || r.type === "embed") && toEmbedUrl(r.url)) body = <div className="relative aspect-video overflow-hidden rounded-2xl bg-black"><iframe src={toEmbedUrl(r.url)!} title={r.title} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" className="absolute inset-0 size-full" /></div>;
  else if (ext) body = <a href={ext} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-3 text-sm font-medium text-royal-600 hover:border-royal-600"><Link2 className="size-4" />Buka tautan<ExternalLink className="size-3.5" /></a>;
  else if (file) body = <a href={file} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-3 text-sm font-medium text-navy-800"><FileText className="size-4" />{r.fileName ?? "Buka file"}</a>;
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      {head}
      {body}
    </div>
  );
}
