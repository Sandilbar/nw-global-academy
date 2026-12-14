"use client";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { useId, useState } from "react";
import { Bold, Heading2, Heading3, ImageIcon, Italic, LinkIcon, List, ListOrdered, Minus, Quote, Redo, Undo, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFormState } from "./action-form";

/**
 * Rich text editor (Tiptap). Submits its HTML in a hidden input named `name`.
 * ALWAYS sanitise on the server with sanitizeRichText() before storing.
 */
export function RichTextEditor({ name, label, defaultValue = "", placeholder = "Tulis konten di sini…", hint, className }: { name: string; label?: string; defaultValue?: string | null; placeholder?: string; hint?: string; className?: string }) {
  const [html, setHtml] = useState(defaultValue || "");
  const id = useId();
  const err = useFormState().fieldErrors?.[name];
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: false }),
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener noreferrer nofollow" } }),
      Image,
    ],
    content: defaultValue || "",
    editorProps: { attributes: { class: "prose-nw", "aria-labelledby": id, "data-placeholder": placeholder } },
    onUpdate: ({ editor }) => setHtml(editor.isEmpty ? "" : editor.getHTML()),
  });
  return (
    <div className={cn("min-w-0", className)}>
      {label && (
        <p id={id} className="mb-1.5 text-sm font-medium text-navy-800">
          {label}
        </p>
      )}
      <div className={cn("nw-editor overflow-hidden rounded-lg border bg-white", err ? "border-danger-600" : "border-line-strong focus-within:border-royal-600")}>
        <Toolbar editor={editor} />
        <EditorContent editor={editor} />
      </div>
      <input type="hidden" name={name} value={html} />
      {hint && !err && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
      {err && <p className="mt-1.5 text-sm text-danger-600">{err}</p>}
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor | null }) {
  if (!editor) return <div className="h-11 border-b border-line bg-paper" />;
  const btn = (active: boolean) => cn("grid size-8 place-items-center rounded-md text-navy-800 hover:bg-sky-50", active && "bg-sky-100");
  const c = () => editor.chain().focus();
  const items: [React.ReactNode, string, () => void, boolean][] = [
    [<Bold key="b" className="size-4" />, "Tebal", () => c().toggleBold().run(), editor.isActive("bold")],
    [<Italic key="i" className="size-4" />, "Miring", () => c().toggleItalic().run(), editor.isActive("italic")],
    [<Heading2 key="h2" className="size-4" />, "Judul", () => c().toggleHeading({ level: 2 }).run(), editor.isActive("heading", { level: 2 })],
    [<Heading3 key="h3" className="size-4" />, "Subjudul", () => c().toggleHeading({ level: 3 }).run(), editor.isActive("heading", { level: 3 })],
    [<List key="ul" className="size-4" />, "Daftar", () => c().toggleBulletList().run(), editor.isActive("bulletList")],
    [<ListOrdered key="ol" className="size-4" />, "Daftar bernomor", () => c().toggleOrderedList().run(), editor.isActive("orderedList")],
    [<Quote key="q" className="size-4" />, "Kutipan", () => c().toggleBlockquote().run(), editor.isActive("blockquote")],
    [<Minus key="hr" className="size-4" />, "Garis", () => c().setHorizontalRule().run(), false],
    [
      <LinkIcon key="a" className="size-4" />,
      "Tautan",
      () => {
        const prev = editor.getAttributes("link").href as string | undefined;
        const url = window.prompt("URL tautan (kosongkan untuk menghapus)", prev ?? "https://");
        if (url === null) return;
        if (!url) c().unsetLink().run();
        else c().extendMarkRange("link").setLink({ href: url }).run();
      },
      editor.isActive("link"),
    ],
    [
      <ImageIcon key="img" className="size-4" />,
      "Gambar (URL dari Media Library)",
      () => {
        const url = window.prompt("URL gambar (salin dari Media Library, mis. /media/…)");
        if (url) c().setImage({ src: url }).run();
      },
      false,
    ],
    [
      <Video key="yt" className="size-4" />,
      "Sisipkan video YouTube",
      () => {
        const url = window.prompt("URL video YouTube");
        const id = url?.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{6,})/)?.[1];
        if (id) c().insertContent(`<p><a href="https://www.youtube.com/watch?v=${id}">Tonton video di YouTube</a></p>`).run();
      },
      false,
    ],
    [<Undo key="u" className="size-4" />, "Urungkan", () => c().undo().run(), false],
    [<Redo key="r" className="size-4" />, "Ulangi", () => c().redo().run(), false],
  ];
  return (
    <div className="flex flex-wrap gap-0.5 border-b border-line bg-paper p-1.5" role="toolbar" aria-label="Format teks">
      {items.map(([icon, title, fn, active]) => (
        <button key={title} type="button" title={title} aria-label={title} aria-pressed={active} className={btn(active)} onClick={fn}>
          {icon}
        </button>
      ))}
    </div>
  );
}
