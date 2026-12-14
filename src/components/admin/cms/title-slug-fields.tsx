"use client";
import { useState } from "react";
import { Input } from "@/components/ui/field";
import { slugify } from "@/lib/utils";

/** Title + slug pair: the slug follows the title until the user edits it (or when it already exists). */
export function TitleSlugFields({
  defaultTitle,
  defaultSlug,
  titleLabel = "Judul",
  slugLabel = "Slug (URL)",
  urlPrefix,
  titleName = "title",
  slugName = "slug",
  maxTitle = 200,
}: {
  defaultTitle?: string | null;
  defaultSlug?: string | null;
  titleLabel?: string;
  slugLabel?: string;
  /** shown in the hint, e.g. "/resources/" */
  urlPrefix?: string;
  titleName?: string;
  slugName?: string;
  maxTitle?: number;
}) {
  const [title, setTitle] = useState(defaultTitle ?? "");
  const [slug, setSlug] = useState(defaultSlug ?? "");
  const [locked, setLocked] = useState(!!defaultSlug);
  return (
    <>
      <Input
        name={titleName}
        label={titleLabel}
        required
        maxLength={maxTitle}
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          if (!locked) setSlug(slugify(e.target.value));
        }}
      />
      <Input
        name={slugName}
        label={slugLabel}
        maxLength={80}
        value={slug}
        placeholder="otomatis dari judul"
        onChange={(e) => {
          setLocked(true);
          setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
        }}
        onBlur={() => setSlug((s) => slugify(s))}
        hint={urlPrefix ? `URL: ${urlPrefix}${slug || "…"} — huruf kecil, angka, dan tanda hubung.` : "Huruf kecil, angka, dan tanda hubung."}
      />
    </>
  );
}
