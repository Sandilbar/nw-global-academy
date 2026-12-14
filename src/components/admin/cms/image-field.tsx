"use client";
import { useEffect, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, ImageIcon, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { FileUpload } from "@/components/ui/file-upload";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { useFormState } from "@/components/ui/action-form";
import { cn } from "@/lib/utils";
import { searchPublicImages, type PickerImage } from "./media-picker-actions";

const IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif";

/**
 * Public image field for CMS content: upload (FileUpload, visibility=public) or pick an existing public
 * image from the Media Library. Submits the image URL in a hidden input named `name`.
 */
export function ImageField({
  name,
  label,
  defaultUrl,
  hint = "JPG, PNG, WEBP atau GIF. Gambar disimpan sebagai media publik.",
  className,
}: {
  name: string;
  label?: string;
  defaultUrl?: string | null;
  hint?: string;
  className?: string;
}) {
  const [url, setUrl] = useState(defaultUrl ?? "");
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState(false);
  const err = useFormState().fieldErrors?.[name];
  return (
    <div className={cn("min-w-0", className)}>
      <FileUpload
        key={version}
        urlName={name}
        label={label}
        visibility="public"
        accept={IMAGE_ACCEPT}
        imagePreview
        defaultUrl={url}
        onUploaded={(a) => setUrl(a?.url ?? "")}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
          <ImageIcon className="size-4" aria-hidden /> Pilih dari Media Library
        </Button>
      </div>
      {hint && !err && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {err && (
        <p className="mt-1.5 text-sm text-danger-600" role="alert">
          {err}
        </p>
      )}
      <MediaPickerDialog
        open={open}
        onClose={() => setOpen(false)}
        onPick={(img) => {
          setUrl(img.url);
          setVersion((v) => v + 1);
          setOpen(false);
        }}
      />
    </div>
  );
}

function MediaPickerDialog({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (img: PickerImage) => void }) {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: PickerImage[]; total: number; perPage: number } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open) return;
    start(async () => {
      const r = await searchPublicImages(term, page);
      if (!r.ok) toast.error(r.message ?? "Gagal memuat media.");
      setData({ items: r.items, total: r.total, perPage: r.perPage });
    });
  }, [open, term, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.perPage)) : 1;
  return (
    <Dialog open={open} onClose={onClose} title="Pilih gambar dari Media Library" size="xl">
      <div
        className="mb-4 flex gap-2"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            setPage(1);
            setTerm(q);
          }
        }}
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama file…" aria-label="Cari gambar" className={cn(inputClass, "h-10 py-2 pl-9")} />
        </div>
        <Button
          size="sm"
          className="h-10"
          onClick={() => {
            setPage(1);
            setTerm(q);
          }}
        >
          Cari
        </Button>
      </div>
      <p className="mb-3 text-xs text-muted">Hanya gambar dengan visibilitas publik yang ditampilkan. Unggah gambar baru melalui tombol &ldquo;Pilih file&rdquo; atau menu Media Library.</p>
      {pending && !data ? (
        <div className="grid h-40 place-items-center text-muted">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : data && data.items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">Belum ada gambar publik{term ? ` untuk “${term}”` : ""}.</p>
      ) : (
        <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4", pending && "opacity-60")}>
          {data?.items.map((img) => (
            <button
              key={img.id}
              type="button"
              onClick={() => onPick(img)}
              className="group overflow-hidden rounded-lg border border-line bg-paper text-left transition hover:border-royal-600 hover:shadow-soft focus-visible:outline-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={img.altText ?? ""} loading="lazy" className="aspect-[4/3] w-full object-cover" />
              <span className="block truncate px-2 py-1.5 text-xs text-navy-800 group-hover:text-royal-600">{img.displayName}</span>
            </button>
          ))}
        </div>
      )}
      {data && pages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted">
          <span>
            Halaman {page} dari {pages}
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1 || pending} onClick={() => setPage((p) => p - 1)} aria-label="Sebelumnya">
              <ChevronLeft className="size-4" />
            </Button>
            <Button variant="secondary" size="sm" disabled={page >= pages || pending} onClick={() => setPage((p) => p + 1)} aria-label="Berikutnya">
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
