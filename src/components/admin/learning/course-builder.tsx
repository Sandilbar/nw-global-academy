"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, Eye, EyeOff, FileText, Lock, Paperclip, Pencil, Plus, Trash2, Clock } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { ActionForm } from "@/components/ui/action-form";
import { Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Badge, EmptyState, StatusBadge } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import {
  createLesson,
  deleteLesson,
  deleteModule,
  duplicateLesson,
  duplicateModule,
  reorderLessons,
  reorderModules,
  saveModule,
  setLessonStatus,
  setModuleStatus,
} from "@/app/admin/(panel)/courses/_lib/builder-actions";
import { ActionButton } from "./action-button";
import { MODULE_STATUSES, statusOptions } from "./labels";
import { MoveButtons, SortableItem, SortableList, arrayMove } from "./sortable";

export type BuilderLesson = {
  id: string;
  title: string;
  status: string;
  publishAt: string | null;
  durationMinutes: number | null;
  accessMode: string;
  resourceCount: number;
};
export type BuilderModule = { id: string; title: string; description: string | null; status: string; lessons: BuilderLesson[] };

export function CourseBuilder({ courseId, modules: initial }: { courseId: string; modules: BuilderModule[] }) {
  const [modules, setModules] = useState(initial);
  const [prevInitial, setPrevInitial] = useState(initial);
  if (prevInitial !== initial) {
    setPrevInitial(initial);
    setModules(initial);
  }
  const [pending, start] = useTransition();
  const router = useRouter();
  const [editing, setEditing] = useState<BuilderModule | "new" | null>(null);

  function persist(prev: BuilderModule[], next: BuilderModule[], call: () => Promise<ActionState>) {
    setModules(next);
    start(async () => {
      const r = await call();
      if (!r.ok) {
        setModules(prev);
        toast.error(r.message ?? "Gagal menyimpan urutan.");
      } else {
        toast.success(r.message ?? "Urutan disimpan.");
        router.refresh();
      }
    });
  }
  const reorderMods = (next: BuilderModule[]) => {
    const prev = modules;
    persist(prev, next, () => reorderModules(courseId, next.map((m) => m.id)));
  };
  const reorderLess = (moduleId: string, nextLessons: BuilderLesson[]) => {
    const prev = modules;
    const next = modules.map((m) => (m.id === moduleId ? { ...m, lessons: nextLessons } : m));
    persist(prev, next, () => reorderLessons(moduleId, nextLessons.map((l) => l.id)));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          Seret <span className="font-medium text-navy-800">⠿</span> atau gunakan tombol panah untuk mengubah urutan. Perubahan urutan tersimpan otomatis.
        </p>
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus className="size-4" /> Tambah modul
        </Button>
      </div>

      {modules.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line-strong bg-white">
          <EmptyState title="Belum ada modul" description="Mulai dengan menambahkan modul (bab/unit), lalu isi dengan lesson." action={<Button size="sm" onClick={() => setEditing("new")}><Plus className="size-4" /> Tambah modul</Button>} />
        </div>
      ) : (
        <SortableList id={`modules-${courseId}`} items={modules} onReorder={reorderMods} labelOf={(m) => `modul ${m.title}`} disabled={pending}>
          <ol className="space-y-4" aria-label="Daftar modul">
            {modules.map((m, mi) => (
              <SortableItem key={m.id} id={m.id} className="rounded-xl border border-line bg-white shadow-soft" handleLabel={`Seret modul ${m.title}`}>
                {({ handle }) => (
                  <div id={`module-${m.id}`}>
                    <div className="flex flex-wrap items-start gap-2 border-b border-line px-3 py-3 sm:px-4">
                      {handle}
                      <div className="min-w-0 flex-1 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold tracking-wide text-muted uppercase">Modul {mi + 1}</span>
                          <StatusBadge status={m.status} />
                          <Badge tone="navy">{m.lessons.length} lesson</Badge>
                        </div>
                        <h3 className="mt-1 font-semibold text-navy-900">{m.title}</h3>
                        {m.description && <p className="mt-0.5 text-sm text-muted">{m.description}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-0.5">
                        <MoveButtons index={mi} count={modules.length} disabled={pending} label={`modul ${m.title}`} onMove={(a, b) => reorderMods(arrayMove(modules, a, b))} />
                        <ActionButton
                          variant="icon"
                          label={m.status === "published" ? `Jadikan draft modul ${m.title}` : `Publikasikan modul ${m.title}`}
                          icon={m.status === "published" ? <EyeOff className="size-4" /> : <Eye className="size-4 text-success-600" />}
                          action={setModuleStatus.bind(null, m.id, m.status === "published" ? "draft" : "published")}
                        />
                        <button type="button" className="inline-grid size-8 place-items-center rounded-lg text-navy-800 hover:bg-sky-50" onClick={() => setEditing(m)} aria-label={`Edit modul ${m.title}`} title="Edit modul">
                          <Pencil className="size-4" />
                        </button>
                        <ActionButton
                          variant="icon"
                          label={`Duplikat modul ${m.title}`}
                          icon={<Copy className="size-4" />}
                          action={duplicateModule.bind(null, m.id)}
                          confirm={{ title: "Duplikat modul?", description: "Modul beserta lesson & resource-nya disalin tepat di bawah modul ini (status draft).", confirmLabel: "Duplikat" }}
                        />
                        <ActionButton
                          variant="icon"
                          label={`Hapus modul ${m.title}`}
                          icon={<Trash2 className="size-4 text-danger-600" />}
                          action={deleteModule.bind(null, m.id)}
                          confirm={{
                            title: `Hapus modul "${m.title}"?`,
                            description: `${m.lessons.length} lesson beserta resource-nya ikut terhapus. Ditolak bila siswa sudah memiliki progres — gunakan status Diarsipkan.`,
                            confirmLabel: "Hapus",
                            danger: true,
                          }}
                        />
                      </div>
                    </div>
                    <ModuleLessons module={m} disabled={pending} onReorder={(next) => reorderLess(m.id, next)} />
                  </div>
                )}
              </SortableItem>
            ))}
          </ol>
        </SortableList>
      )}

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Tambah modul" : "Edit modul"}>
        {editing !== null && (
          <ActionForm action={saveModule} className="grid gap-4" onSuccess={() => setEditing(null)} key={editing === "new" ? "new" : editing.id}>
            <input type="hidden" name="courseId" value={courseId} />
            {editing !== "new" && <input type="hidden" name="id" value={editing.id} />}
            <Input name="title" label="Judul modul" required maxLength={200} defaultValue={editing === "new" ? "" : editing.title} autoFocus />
            <Textarea name="description" label="Deskripsi (opsional)" rows={3} maxLength={2000} defaultValue={editing === "new" ? "" : (editing.description ?? "")} />
            <Select name="status" label="Status" options={statusOptions(MODULE_STATUSES)} defaultValue={editing === "new" ? "published" : editing.status} hint="Lesson di modul Draft/Diarsipkan tidak terlihat oleh siswa." />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setEditing(null)}>
                Batal
              </Button>
              <SubmitButton pendingText="Menyimpan…">Simpan</SubmitButton>
            </div>
          </ActionForm>
        )}
      </Dialog>
    </div>
  );
}

function ModuleLessons({ module: m, disabled, onReorder }: { module: BuilderModule; disabled: boolean; onReorder: (next: BuilderLesson[]) => void }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="px-3 py-3 sm:px-4">
      {m.lessons.length === 0 ? (
        <p className="px-1 py-2 text-sm text-muted">Belum ada lesson di modul ini.</p>
      ) : (
        <SortableList id={`lessons-${m.id}`} items={m.lessons} onReorder={onReorder} labelOf={(l) => `lesson ${l.title}`} disabled={disabled}>
          <ol className="divide-y divide-line rounded-lg border border-line" aria-label={`Lesson di modul ${m.title}`}>
            {m.lessons.map((l, li) => (
              <SortableItem key={l.id} id={l.id} className="bg-white first:rounded-t-lg last:rounded-b-lg" handleLabel={`Seret lesson ${l.title}`}>
                {({ handle }) => (
                  <div className="flex flex-wrap items-center gap-2 px-2 py-2 sm:flex-nowrap">
                    {handle}
                    <FileText className="size-4 shrink-0 text-muted" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <Link href={`/admin/lessons/${l.id}`} className="font-medium text-navy-900 hover:text-royal-600 hover:underline">
                        {l.title}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                        <StatusBadge status={l.status} />
                        {l.status === "scheduled" && l.publishAt && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3" aria-hidden /> {formatDateTime(l.publishAt)} WITA
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Paperclip className="size-3" aria-hidden /> {l.resourceCount} resource
                        </span>
                        {l.durationMinutes ? <span>· {l.durationMinutes} menit</span> : null}
                        {l.accessMode === "classes" && (
                          <span className="inline-flex items-center gap-1 text-warning-600">
                            <Lock className="size-3" aria-hidden /> kelas tertentu
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <MoveButtons index={li} count={m.lessons.length} disabled={disabled} label={`lesson ${l.title}`} onMove={(a, b) => onReorder(arrayMove(m.lessons, a, b))} />
                      <ActionButton
                        variant="icon"
                        label={l.status === "published" ? `Jadikan draft lesson ${l.title}` : `Publikasikan lesson ${l.title}`}
                        icon={l.status === "published" ? <EyeOff className="size-4" /> : <Eye className="size-4 text-success-600" />}
                        action={setLessonStatus.bind(null, l.id, l.status === "published" ? "draft" : "published")}
                      />
                      <Link href={`/admin/lessons/${l.id}`} className="inline-grid size-8 place-items-center rounded-lg text-navy-800 hover:bg-sky-50" aria-label={`Edit lesson ${l.title}`} title="Edit lesson">
                        <Pencil className="size-4" />
                      </Link>
                      <ActionButton variant="icon" label={`Duplikat lesson ${l.title}`} icon={<Copy className="size-4" />} action={duplicateLesson.bind(null, l.id)} />
                      <ActionButton
                        variant="icon"
                        label={`Hapus lesson ${l.title}`}
                        icon={<Trash2 className="size-4 text-danger-600" />}
                        action={deleteLesson.bind(null, l.id)}
                        confirm={{ title: `Hapus lesson "${l.title}"?`, description: "Resource di lesson ini ikut terhapus (file di media library tetap ada).", confirmLabel: "Hapus", danger: true }}
                      />
                    </div>
                  </div>
                )}
              </SortableItem>
            ))}
          </ol>
        </SortableList>
      )}
      {adding ? (
        <ActionForm action={createLesson} resetOnSuccess className="mt-3 flex flex-wrap items-start gap-2">
          <input type="hidden" name="moduleId" value={m.id} />
          <Input name="title" placeholder="Judul lesson baru" aria-label="Judul lesson baru" maxLength={200} className="min-w-[14rem] flex-1" autoFocus />
          <SubmitButton size="sm" className="h-11" pendingText="Menambah…">
            Tambah
          </SubmitButton>
          <Button variant="ghost" size="sm" className="h-11" onClick={() => setAdding(false)}>
            Selesai
          </Button>
        </ActionForm>
      ) : (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAdding(true)}>
          <Plus className="size-4" /> Tambah lesson
        </Button>
      )}
    </div>
  );
}
