"use client";
import { useState } from "react";
import Link from "next/link";
import type { ActionState } from "@/lib/action-state";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, Input, Textarea } from "@/components/ui/field";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, CardHeader } from "@/components/ui/primitives";
import { buttonClass } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { ImageField } from "./image-field";
import { CtaEditor, ItemsEditor, StringListEditor, type Cta, type Item } from "./section-editors";
import { LIST_TYPE_SOURCE, fieldsFor, type SectionField } from "./sections";

export type SectionFormValue = {
  id: string;
  key: string;
  type: string;
  eyebrow: string | null;
  title: string | null;
  subtitle: string | null;
  body: string | null;
  imageUrl: string | null;
  data: Record<string, unknown>;
  enabled: boolean;
};

const str = (v: unknown) => (typeof v === "string" ? v : "");
const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []) as string[];
const cta = (v: unknown): Cta => {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { label: str(o.label), href: str(o.href) };
};
const items = (v: unknown): Item[] =>
  Array.isArray(v)
    ? v.map((x) => {
        const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
        return { icon: str(o.icon), title: str(o.title), text: str(o.text) };
      })
    : [];

/** Structured editor for one page section; the `data` JSON is assembled client-side and validated server-side. */
export function SectionForm({ section, action, backHref }: { section: SectionFormValue; action: (prev: ActionState, fd: FormData) => Promise<ActionState>; backHref: string }) {
  const fields = fieldsFor(section.type);
  const has = (f: SectionField) => fields.includes(f);
  const d = section.data ?? {};

  const [primaryCta, setPrimaryCta] = useState<Cta>(cta(d.primaryCta));
  const [secondaryCta, setSecondaryCta] = useState<Cta>(cta(d.secondaryCta));
  const [ctaBtn, setCtaBtn] = useState<Cta>(cta(d.cta));
  const [badges, setBadges] = useState<string[]>(strArr(d.badges));
  const [imageCaption, setImageCaption] = useState(str(d.imageCaption));
  const [itemList, setItemList] = useState<Item[]>(items(d.items));
  const [anchor, setAnchor] = useState(str(d.anchor));
  const [points, setPoints] = useState<string[]>(strArr(d.points));
  const [limit, setLimit] = useState(typeof d.limit === "number" ? String(d.limit) : "");
  const [vision, setVision] = useState(str(d.vision));
  const [mission, setMission] = useState<string[]>(strArr(d.mission));
  const [raw, setRaw] = useState(() => JSON.stringify(d, null, 2));

  const payload: Record<string, unknown> = {};
  if (has("primaryCta")) payload.primaryCta = primaryCta;
  if (has("secondaryCta")) payload.secondaryCta = secondaryCta;
  if (has("cta")) payload.cta = ctaBtn;
  if (has("badges")) payload.badges = badges;
  if (has("imageCaption")) payload.imageCaption = imageCaption;
  if (has("items")) payload.items = itemList;
  if (has("anchor")) payload.anchor = anchor;
  if (has("points")) payload.points = points;
  if (has("limit")) payload.limit = limit;
  if (has("vision")) payload.vision = vision;
  if (has("mission")) payload.mission = mission;

  return (
    <ActionForm action={action} className="grid gap-6">
      <input type="hidden" name={has("raw") ? "rawData" : "data"} value={has("raw") ? raw : JSON.stringify(payload)} />
      <Card>
        <CardHeader title="Konten utama" description={`Tipe section: ${section.type} · kunci: ${section.key}`} />
        <div className="grid gap-4 p-5">
          {has("eyebrow") && <Input name="eyebrow" label="Eyebrow (label kecil di atas judul)" maxLength={120} defaultValue={section.eyebrow ?? ""} />}
          {has("title") && <Input name="title" label="Judul" maxLength={200} defaultValue={section.title ?? ""} />}
          {has("subtitle") && <Textarea name="subtitle" label="Subjudul / deskripsi singkat" rows={3} maxLength={600} defaultValue={section.subtitle ?? ""} />}
          {has("body") && <RichTextEditor name="body" label="Isi" defaultValue={section.body ?? ""} />}
          {has("vision") && (
            <div>
              <label htmlFor="vision" className="mb-1.5 block text-sm font-medium text-navy-800">
                Visi
              </label>
              <textarea id="vision" className={cn(inputClass, "resize-y")} rows={3} maxLength={600} value={vision} onChange={(e) => setVision(e.target.value)} />
            </div>
          )}
          {has("mission") && <StringListEditor label="Misi" values={mission} onChange={setMission} multiline maxLength={300} addLabel="Tambah misi" />}
          <Checkbox name="enabled" label="Tampilkan section ini di website" defaultChecked={section.enabled} />
        </div>
      </Card>

      {has("image") && (
        <Card>
          <CardHeader title="Gambar" />
          <div className="grid gap-4 p-5">
            <ImageField name="imageUrl" label="Gambar section" defaultUrl={section.imageUrl} />
            {has("imageCaption") && (
              <div>
                <label htmlFor="imageCaption" className="mb-1.5 block text-sm font-medium text-navy-800">
                  Keterangan gambar
                </label>
                <input id="imageCaption" className={inputClass} maxLength={120} value={imageCaption} onChange={(e) => setImageCaption(e.target.value)} />
              </div>
            )}
          </div>
        </Card>
      )}

      {(has("primaryCta") || has("secondaryCta") || has("cta") || has("badges") || has("points")) && (
        <Card>
          <CardHeader title="Tombol & poin" description="Kosongkan teks dan tautan untuk menyembunyikan tombol." />
          <div className="grid gap-4 p-5">
            {has("primaryCta") && <CtaEditor label="Tombol utama" value={primaryCta} onChange={setPrimaryCta} />}
            {has("secondaryCta") && <CtaEditor label="Tombol kedua" value={secondaryCta} onChange={setSecondaryCta} />}
            {has("cta") && <CtaEditor label="Tombol" value={ctaBtn} onChange={setCtaBtn} />}
            {has("badges") && <StringListEditor label="Badge" hint="Label singkat di bawah judul, mis. “Small class · maks. 5 siswa”." values={badges} onChange={setBadges} max={8} maxLength={80} addLabel="Tambah badge" />}
            {has("points") && <StringListEditor label="Poin" values={points} onChange={setPoints} maxLength={160} addLabel="Tambah poin" />}
          </div>
        </Card>
      )}

      {has("items") && <ItemsEditor items={itemList} onChange={setItemList} />}

      {(has("limit") || has("anchor")) && (
        <Card>
          <CardHeader title="Pengaturan tampilan" description={LIST_TYPE_SOURCE[section.type] ? `Isi diambil otomatis dari: ${LIST_TYPE_SOURCE[section.type]}` : undefined} />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            {has("limit") && (
              <div>
                <label htmlFor="limit" className="mb-1.5 block text-sm font-medium text-navy-800">
                  Jumlah maksimal ditampilkan
                </label>
                <input id="limit" type="number" min={1} max={24} className={inputClass} value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="otomatis" />
                <p className="mt-1.5 text-xs text-muted">Kosongkan untuk jumlah bawaan.</p>
              </div>
            )}
            {has("anchor") && (
              <div>
                <label htmlFor="anchor" className="mb-1.5 block text-sm font-medium text-navy-800">
                  Anchor (ID tautan)
                </label>
                <input id="anchor" className={inputClass} maxLength={40} value={anchor} onChange={(e) => setAnchor(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} placeholder="mis. learning-experience" />
                <p className="mt-1.5 text-xs text-muted">Dipakai untuk tautan seperti /#{anchor || "anchor"}.</p>
              </div>
            )}
          </div>
        </Card>
      )}

      {has("raw") && (
        <Card>
          <CardHeader title="Data tambahan (JSON)" description="Tipe section ini tidak memiliki editor khusus. Ubah data dengan hati-hati (format JSON objek)." />
          <div className="p-5">
            <textarea aria-label="Data JSON" className={cn(inputClass, "min-h-[12rem] font-mono text-sm")} value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} />
          </div>
        </Card>
      )}

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-2 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <SubmitButton pendingText="Menyimpan…">Simpan section</SubmitButton>
        <Link href={backHref} className={buttonClass("ghost", "md")}>
          Kembali
        </Link>
      </div>
    </ActionForm>
  );
}
