"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/field";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, CardHeader } from "@/components/ui/primitives";
import { buttonClass } from "@/components/ui/button";
import { ImageField } from "../image-field";
import { TitleSlugFields } from "../title-slug-fields";
import { statusOptions } from "../options";
import { ARTICLE_CONFIG, type ArticleType } from "./config";

export type ArticleFormValue = {
  id: string | null;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  thumbnailUrl: string | null;
  categoryId: string;
  tags: string;
  authorName: string;
  status: string;
  publishedAt: string; // datetime-local (WITA)
  featured: boolean;
  seoTitle: string;
  seoDescription: string;
};

export function ArticleForm({
  type,
  value,
  categories,
  action,
}: {
  type: ArticleType;
  value: ArticleFormValue;
  categories: { value: string; label: string }[];
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
}) {
  const cfg = ARTICLE_CONFIG[type];
  const router = useRouter();
  const [status, setStatus] = useState(value.status);
  return (
    <ActionForm
      action={action}
      onSuccess={(s) => {
        if (!value.id && typeof s.data?.id === "string") router.push(`${cfg.basePath}/${s.data.id}`);
      }}
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]"
    >
      <div className="grid min-w-0 gap-6">
        <Card>
          <CardHeader title="Konten" />
          <div className="grid gap-4 p-5">
            <TitleSlugFields defaultTitle={value.title} defaultSlug={value.slug} urlPrefix={`${cfg.publicBase}/`} />
            <Textarea name="excerpt" label="Ringkasan" rows={3} maxLength={400} defaultValue={value.excerpt} hint="Tampil di kartu artikel dan hasil pencarian. Maksimal 400 karakter." />
            <RichTextEditor name="content" label="Isi artikel" defaultValue={value.content} />
          </div>
        </Card>
        <Card>
          <CardHeader title="SEO" description="Opsional. Bila kosong, judul dan ringkasan artikel yang dipakai." />
          <div className="grid gap-4 p-5">
            <Input name="seoTitle" label="Judul SEO" maxLength={120} defaultValue={value.seoTitle} hint="Disarankan ≤ 60 karakter." />
            <Textarea name="seoDescription" label="Deskripsi SEO" rows={3} maxLength={300} defaultValue={value.seoDescription} hint="Disarankan 120–160 karakter." />
          </div>
        </Card>
      </div>
      <div className="grid gap-6 lg:sticky lg:top-20">
        <Card>
          <CardHeader title="Publikasi" />
          <div className="grid gap-4 p-5">
            <Select name="status" label="Status" options={statusOptions("draft", "published", "scheduled", "archived")} value={status} onChange={(e) => setStatus(e.target.value)} />
            <Input
              name="publishedAt"
              type="datetime-local"
              label="Tanggal terbit (WITA)"
              defaultValue={value.publishedAt}
              required={status === "scheduled"}
              hint={
                status === "scheduled"
                  ? "Wajib diisi dengan waktu di masa depan. Artikel otomatis tampil pada waktu tersebut."
                  : status === "published"
                    ? "Kosongkan untuk memakai waktu sekarang."
                    : "Opsional."
              }
            />
            <Checkbox name="featured" label="Tampilkan sebagai unggulan" defaultChecked={value.featured} />
            <div className="flex flex-wrap gap-2 pt-1">
              <SubmitButton pendingText="Menyimpan…">{value.id ? "Simpan perubahan" : `Buat ${cfg.singular}`}</SubmitButton>
              <Link href={cfg.basePath} className={buttonClass("ghost", "md")}>
                Batal
              </Link>
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Detail" />
          <div className="grid gap-4 p-5">
            <ImageField name="thumbnailUrl" label="Thumbnail" defaultUrl={value.thumbnailUrl} hint="Rasio 16:9 disarankan." />
            <Select name="categoryId" label="Kategori" options={categories} placeholder="— Tanpa kategori —" defaultValue={value.categoryId} />
            <Input name="tags" label="Tag" maxLength={1000} defaultValue={value.tags} hint="Pisahkan dengan koma, mis. speaking, ielts, tips." />
            <Input name="authorName" label="Nama penulis" maxLength={120} defaultValue={value.authorName} />
          </div>
        </Card>
      </div>
    </ActionForm>
  );
}
