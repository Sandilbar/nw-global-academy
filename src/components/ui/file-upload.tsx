"use client";
import { useRef, useState } from "react";
import { FileUp, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { cn, formatBytes } from "@/lib/utils";

export type UploadedAsset = { id: string; url: string; displayName: string; mimeType: string; sizeBytes: number; category: string; visibility: string };

/**
 * Uploads a file to POST /api/uploads and stores the result in hidden inputs:
 *   `${name}`      → asset id   (e.g. name="assetId")
 *   `${urlName}`   → asset url  (optional, e.g. urlName="imageUrl" for CMS image fields)
 * Works inside any <form>/<ActionForm>.
 */
export function FileUpload({
  name,
  urlName,
  label,
  accept,
  purpose = "library",
  visibility = "private",
  category,
  defaultAsset,
  defaultUrl,
  hint,
  onUploaded,
  className,
  imagePreview,
}: {
  name?: string;
  urlName?: string;
  label?: string;
  accept?: string;
  purpose?: "library" | "submission" | "avatar";
  visibility?: "public" | "private";
  category?: "worksheet";
  defaultAsset?: Pick<UploadedAsset, "id" | "url" | "displayName"> | null;
  defaultUrl?: string | null;
  hint?: string;
  onUploaded?: (a: UploadedAsset | null) => void;
  className?: string;
  imagePreview?: boolean;
}) {
  const [asset, setAsset] = useState<Pick<UploadedAsset, "id" | "url" | "displayName"> | null>(defaultAsset ?? null);
  const [url, setUrl] = useState<string>(defaultUrl ?? defaultAsset?.url ?? "");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("purpose", purpose);
      fd.set("visibility", visibility);
      if (category) fd.set("category", category);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Upload gagal.");
      setAsset(json.asset);
      setUrl(json.asset.url);
      onUploaded?.(json.asset);
      toast.success("File berhasil diunggah.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const clear = () => {
    setAsset(null);
    setUrl("");
    onUploaded?.(null);
  };

  return (
    <div className={cn("min-w-0", className)}>
      {label && <p className="mb-1.5 text-sm font-medium text-navy-800">{label}</p>}
      {name && <input type="hidden" name={name} value={asset?.id ?? ""} />}
      {urlName && <input type="hidden" name={urlName} value={url} />}
      {url && imagePreview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="mb-2 h-32 w-auto max-w-full rounded-lg border border-line object-cover" />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label className={cn("inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-dashed border-line-strong bg-white px-4 text-sm font-medium text-navy-800 hover:border-navy-800 hover:bg-sky-50", busy && "pointer-events-none opacity-60")}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
          {busy ? "Mengunggah…" : asset || url ? "Ganti file" : "Pilih file"}
          <input ref={inputRef} type="file" accept={accept} className="sr-only" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
        {(asset || url) && (
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-sky-50 py-1 pr-1.5 pl-3 text-sm text-navy-800">
            <a href={url || asset?.url} target="_blank" rel="noreferrer" className="truncate hover:underline">
              {asset?.displayName ?? url.split("/").pop()}
            </a>
            <button type="button" onClick={clear} className="rounded-full p-0.5 hover:bg-sky-100" aria-label="Hapus file">
              <X className="size-3.5" />
            </button>
          </span>
        )}
      </div>
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export { formatBytes };
