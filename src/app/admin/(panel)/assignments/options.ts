import "server-only";
import type { SessionUser } from "@/lib/auth/session";
import { getLearningScope } from "@/components/admin/learning/server/scope";
import { loadClassOptions, loadCourseOptions, loadLessonOptions, loadModuleOptions } from "@/components/admin/learning/server/options";

export async function workOptions(me: SessionUser) {
  const scope = await getLearningScope(me);
  const cs = await loadCourseOptions(scope);
  const ids = cs.map((c) => c.id);
  const [ms, ls, cl] = await Promise.all([loadModuleOptions(ids), loadLessonOptions(ids), loadClassOptions(scope)]);
  const ct = new Map(cs.map((c) => [c.id, c.title]));
  return {
    scope,
    courses: cs.map((c) => ({ value: c.id, label: c.label })),
    modules: ms.map((m) => ({ value: m.id, label: `${ct.get(m.courseId)} › ${m.title}` })),
    lessons: ls.map((l) => ({ value: l.id, label: `${ct.get(l.courseId)} › ${l.title}` })),
    classes: cl.map((c) => ({ value: c.id, label: c.name })),
  };
}
