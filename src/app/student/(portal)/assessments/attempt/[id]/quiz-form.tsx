"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Clock } from "lucide-react";
import { initialActionState } from "@/lib/action-state";
import { saveAnswersAction, submitAttemptAction } from "../../../../_actions/assessment";

type Q = { id: string; type: string; prompt: string; points: number; options: { id: string; text: string }[]; answer: { optionId: string | null; text: string | null } | null };

export function QuizForm({ attemptId, deadline, questions }: { attemptId: string; deadline: string | null; questions: Q[] }) {
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const [left, setLeft] = useState<number | null>(() => (deadline ? new Date(deadline).getTime() - Date.now() : null));
  const [dirty, setDirty] = useState(false);
  const [saving, startSave] = useTransition();
  const [submitting, startSubmit] = useTransition();
  const submitted = useRef(false);

  const submit = useCallback(() => {
    if (submitted.current || !form.current) return;
    submitted.current = true;
    const fd = new FormData(form.current);
    startSubmit(async () => {
      const r = await submitAttemptAction(initialActionState, fd);
      if (r && !r.ok) {
        submitted.current = false;
        toast.error(r.message ?? "Gagal mengumpulkan.");
      }
    });
  }, []);

  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => {
      const ms = new Date(deadline).getTime() - Date.now();
      setLeft(ms);
      if (ms <= 0) {
        clearInterval(t);
        toast.info("Waktu habis — jawaban dikumpulkan otomatis.");
        submit();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [deadline, submit]);

  // autosave every 20s when changed
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => {
      if (!form.current || submitted.current) return;
      const fd = new FormData(form.current);
      startSave(async () => {
        const r = await saveAnswersAction(initialActionState, fd);
        if (r.ok) setDirty(false);
        else if ((r.data as { finished?: boolean })?.finished) router.refresh();
      });
    }, 20000);
    return () => clearTimeout(t);
  }, [dirty, router]);

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty && !submitted.current) e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const answered = (q: Q) => !!(q.answer?.optionId || q.answer?.text);
  const mm = left != null ? Math.max(0, Math.floor(left / 60000)) : 0;
  const ss = left != null ? Math.max(0, Math.floor((left % 60000) / 1000)) : 0;
  return (
    <form ref={form} onChange={() => setDirty(true)} onSubmit={(e) => { e.preventDefault(); if (confirm("Kumpulkan jawaban sekarang? Jawaban tidak bisa diubah lagi.")) submit(); }}>
      <input type="hidden" name="attemptId" value={attemptId} />
      <div className="sticky top-14 z-20 -mx-4 mb-6 flex items-center justify-between gap-3 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border lg:top-4">
        <span className="text-sm text-muted">{saving ? "Menyimpan…" : dirty ? "Ada perubahan belum tersimpan" : "Tersimpan"}</span>
        {left != null && <span className={`flex items-center gap-2 font-mono text-lg font-bold tabular-nums ${left < 60000 ? "text-danger-600" : "text-navy-900"}`} role="timer" aria-live="off"><Clock className="size-5" />{String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}</span>}
      </div>
      <ol className="space-y-5">
        {questions.map((q, i) => (
          <li key={q.id} className="rounded-2xl border border-line bg-white p-5 sm:p-6">
            <fieldset>
              <legend className="flex gap-3 font-medium text-navy-900"><span className="font-display font-bold text-gold-600">{i + 1}.</span><span className="whitespace-pre-wrap">{q.prompt}</span></legend>
              <p className="mt-1 pl-7 text-xs text-muted">{q.points} poin</p>
              <div className="mt-4 grid gap-2 pl-0 sm:pl-7">
                {q.options.length ? (
                  q.options.map((o) => (
                    <label key={o.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-2 has-[:checked]:border-royal-600 has-[:checked]:bg-sky-50">
                      <input type="radio" name={`q_${q.id}`} value={o.id} defaultChecked={q.answer?.optionId === o.id} className="size-4 accent-royal-600" />
                      <span>{o.text}</span>
                    </label>
                  ))
                ) : q.type === "true_false" ? (
                  ["true", "false"].map((v) => (
                    <label key={v} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 has-[:checked]:border-royal-600 has-[:checked]:bg-sky-50">
                      <input type="radio" name={`q_${q.id}`} value={v} defaultChecked={q.answer?.text === v} className="size-4 accent-royal-600" />{v === "true" ? "True" : "False"}
                    </label>
                  ))
                ) : q.type === "short_answer" ? (
                  <textarea name={`q_${q.id}`} defaultValue={q.answer?.text ?? ""} rows={4} maxLength={5000} className="w-full rounded-xl border border-line-strong p-3 focus:border-royal-600 focus:outline-none" aria-label={`Jawaban soal ${i + 1}`} />
                ) : (
                  <input name={`q_${q.id}`} defaultValue={q.answer?.text ?? ""} maxLength={500} autoComplete="off" className="h-12 w-full rounded-xl border border-line-strong px-3 focus:border-royal-600 focus:outline-none" aria-label={`Jawaban soal ${i + 1}`} />
                )}
              </div>
            </fieldset>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-5">
        <p className="text-sm text-muted">{questions.filter(answered).length} soal sudah pernah tersimpan dari {questions.length}</p>
        <button disabled={submitting} className="inline-flex h-12 items-center rounded-full bg-navy-900 px-7 font-semibold text-white hover:bg-navy-800 disabled:opacity-60">{submitting ? "Mengumpulkan…" : "Kumpulkan jawaban"}</button>
      </div>
    </form>
  );
}
