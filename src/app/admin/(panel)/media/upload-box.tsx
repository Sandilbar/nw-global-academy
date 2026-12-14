"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileUpload } from "@/components/ui/file-upload";

export function UploadBox() {
  const router = useRouter();
  const [vis, setVis] = useState<"public" | "private">("public");
  const [k, setK] = useState(0);
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-white p-5">
      <div className="mb-3 flex gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="radio" checked={vis === "public"} onChange={() => setVis("public")} className="accent-royal-600" />Publik (gambar website)</label>
        <label className="flex items-center gap-2"><input type="radio" checked={vis === "private"} onChange={() => setVis("private")} className="accent-royal-600" />Privat (materi belajar)</label>
      </div>
      <FileUpload key={`${vis}-${k}`} label="Upload file" purpose="library" visibility={vis} onUploaded={(a) => { if (a) { router.refresh(); setK((x) => x + 1); } }} hint="Gambar maks. 5 MB; PDF/dokumen/audio/video sesuai batas server." />
    </div>
  );
}
