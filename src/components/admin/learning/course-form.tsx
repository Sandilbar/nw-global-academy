"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { Input, Select, Textarea } from "@/components/ui/field";
import { FileUpload } from "@/components/ui/file-upload";
import { SubmitButton } from "@/components/ui/submit-button";
import { ButtonLink } from "@/components/ui/button";
import { slugify } from "@/lib/utils";
import { saveCourse } from "@/app/admin/(panel)/courses/_lib/actions";
import { COURSE_STATUSES, statusOptions } from "./labels";

type Course = {
  id: string;
  programId: string;
  levelId: string | null;
  title: string;
  slug: string;
  description: string | null;
  coverUrl: string | null;
  status: string;
  sortOrder: number;
};

export function CourseForm({
  programs,
  levels,
  course,
  cancelHref,
}: {
  programs: { id: string; name: string }[];
  levels: { id: string; programId: string; name: string }[];
  course?: Course;
  cancelHref: string;
}) {
  const router = useRouter();
  const [programId, setProgramId] = useState(course?.programId ?? "");
  const [levelId, setLevelId] = useState(course?.levelId ?? "");
  const [title, setTitle] = useState(course?.title ?? "");
  const [slug, setSlug] = useState(course?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!course);
  const levelOpts = levels.filter((l) => l.programId === programId).map((l) => ({ value: l.id, label: l.name }));

  return (
    <ActionForm
      action={saveCourse}
      className="grid gap-5 p-5 sm:grid-cols-2"
      onSuccess={(s) => {
        if (!course && typeof s.data?.href === "string") router.push(s.data.href);
      }}
    >
      {course && <input type="hidden" name="id" value={course.id} />}
      <Select
        name="programId"
        label="Program"
        required
        placeholder="Pilih program…"
        options={programs.map((p) => ({ value: p.id, label: p.name }))}
        value={programId}
        onChange={(e) => {
          setProgramId(e.target.value);
          setLevelId("");
        }}
      />
      <Select
        name="levelId"
        label="Level"
        placeholder={programId ? "Semua level di program ini" : "Pilih program dahulu"}
        options={levelOpts}
        value={levelId}
        onChange={(e) => setLevelId(e.target.value)}
        disabled={!programId}
        hint="Kosongkan bila course berlaku untuk semua level di program."
      />
      <Input
        name="title"
        label="Judul course"
        required
        maxLength={200}
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          if (!slugTouched) setSlug(slugify(e.target.value));
        }}
        className="sm:col-span-2"
      />
      <Input
        name="slug"
        label="Slug (URL)"
        maxLength={120}
        value={slug}
        onChange={(e) => {
          setSlugTouched(true);
          setSlug(e.target.value);
        }}
        hint="Otomatis dari judul; harus unik. Hanya huruf kecil, angka, dan tanda hubung."
      />
      <Input name="sortOrder" type="number" label="Urutan tampil" min={0} defaultValue={course?.sortOrder ?? 0} hint="Angka kecil tampil lebih dulu." />
      <Textarea name="description" label="Deskripsi singkat" rows={4} maxLength={3000} defaultValue={course?.description ?? ""} className="sm:col-span-2" />
      <FileUpload
        urlName="coverUrl"
        label="Gambar cover"
        accept=".jpg,.jpeg,.png,.webp"
        visibility="public"
        purpose="library"
        imagePreview
        defaultUrl={course?.coverUrl}
        hint="JPG/PNG/WebP, maks. 8 MB. Disimpan sebagai media publik."
        className="sm:col-span-2"
      />
      <Select name="status" label="Status" required options={statusOptions(COURSE_STATUSES)} defaultValue={course?.status ?? "draft"} hint="Siswa hanya melihat course berstatus Published." />
      <div className="flex flex-wrap items-end justify-end gap-2 sm:col-span-2">
        <ButtonLink href={cancelHref} variant="secondary">
          Batal
        </ButtonLink>
        <SubmitButton pendingText="Menyimpan…">{course ? "Simpan perubahan" : "Buat course"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
