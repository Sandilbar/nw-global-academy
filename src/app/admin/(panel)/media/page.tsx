import { and, count, desc, eq, ilike, ne, type SQL } from "drizzle-orm";
import { FileText, Pencil, Trash2 } from "lucide-react";
import { db } from "@/db";
import { mediaAssets } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { getPage, sp } from "@/lib/pagination";
import { assetUrl } from "@/lib/uploads";
import { buttonClass } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { ConfirmAction } from "@/components/ui/confirm";
import { Badge, Card, EmptyState, PageHeader, Pagination } from "@/components/ui/primitives";
import { DialogForm } from "@/components/admin/academic/dialog-form";
import { CopyButton } from "@/components/admin/academic/copy-button";
import { formatBytes, formatDate } from "@/lib/utils";
import { deleteMediaAction, updateMediaAction } from "./actions";
import { UploadBox } from "./upload-box";

export const metadata = { title: "Media" };

export default async function Media({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("media.manage");
  const s = await searchParams;
  const q = sp(s, "q") ?? "";
  const vis = sp(s, "visibility") ?? "";
  const { page, perPage, offset } = getPage(s, 36);
  const conds: (SQL | undefined)[] = [ne(mediaAssets.purpose, "submission"), ne(mediaAssets.purpose, "avatar")];
  if (q) conds.push(ilike(mediaAssets.displayName, `%${q.replace(/[%_\\]/g, "\\$&")}%`));
  if (vis === "public" || vis === "private") conds.push(eq(mediaAssets.visibility, vis));
  const where = and(...conds);
  const [rows, [{ n }]] = await Promise.all([db.select().from(mediaAssets).where(where).orderBy(desc(mediaAssets.createdAt)).limit(perPage).offset(offset), db.select({ n: count() }).from(mediaAssets).where(where)]);
  return (
    <>
      <PageHeader title="Media Library" description="Gambar publik dipakai di website. File privat (materi) hanya bisa dibuka siswa yang berhak." />
      <UploadBox />
      <form className="my-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Cari nama file…" className="h-10 min-w-60 rounded-xl border border-line-strong bg-white px-3 text-sm" />
        <select name="visibility" defaultValue={vis} className="h-10 rounded-xl border border-line-strong bg-white px-3 text-sm"><option value="">Semua</option><option value="public">Publik</option><option value="private">Privat</option></select>
        <button className={buttonClass("secondary", "md", "h-10")}>Terapkan</button>
      </form>
      {rows.length ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {rows.map((a) => {
            const url = assetUrl(a);
            return (
              <Card key={a.id} className="overflow-hidden">
                <a href={url} target="_blank" className="grid aspect-square place-items-center bg-paper">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {a.mimeType.startsWith("image/") ? <img src={url} alt={a.altText ?? ""} loading="lazy" className="size-full object-cover" /> : <FileText className="size-10 text-muted" />}
                </a>
                <div className="p-3">
                  <p className="truncate text-sm font-medium text-navy-900" title={a.displayName}>{a.displayName}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted"><Badge tone={a.visibility === "public" ? "success" : "navy"}>{a.visibility === "public" ? "Publik" : "Privat"}</Badge>{formatBytes(a.sizeBytes)}</p>
                  <p className="text-xs text-muted">{formatDate(a.createdAt)}</p>
                  <div className="mt-2 flex items-center gap-1">
                    <CopyButton value={url} label="URL" compact />
                    <DialogForm action={updateMediaAction.bind(null, a.id)} title="Edit file" triggerIcon={<Pencil className="size-4" />} triggerAriaLabel="Edit" triggerVariant="ghost"><div className="grid gap-4"><Input name="displayName" label="Nama" required defaultValue={a.displayName} /><Input name="altText" label="Alt text (aksesibilitas)" defaultValue={a.altText ?? ""} /></div></DialogForm>
                    <ConfirmAction action={deleteMediaAction.bind(null, a.id)} label={<Trash2 className="size-4" />} title="Hapus file?" description="File akan dihapus permanen dari penyimpanan." variant="ghost" size="sm" />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : <EmptyState title="Belum ada file" />}
      <div className="mt-4"><Pagination page={page} perPage={perPage} total={Number(n)} basePath="/admin/media" params={{ q, visibility: vis }} /></div>
    </>
  );
}
