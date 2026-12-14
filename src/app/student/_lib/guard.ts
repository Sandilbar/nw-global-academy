import "server-only";
import { redirect } from "next/navigation";
import { AuthError, assertStudent, requireStudent, type StudentSession } from "@/lib/auth/session";

/**
 * Student portal guards (wrap the shared guards from src/lib/auth/session.ts).
 *  - requirePortalStudent(): EVERY student page. Logged-in active student, else /student/login.
 *    Students flagged mustChangePassword are sent to /student/profile?change=1 until they change it.
 *  - assertPortalStudent(): EVERY student Server Action (inside runAction). Throws AuthError.
 * The student id ALWAYS comes from the returned session (s.student.id) — never from input.
 */
export async function requirePortalStudent(opts: { allowMustChange?: boolean } = {}): Promise<StudentSession> {
  const s = await requireStudent();
  if (s.mustChangePassword && !opts.allowMustChange) redirect("/student/profile?change=1");
  return s;
}

export async function assertPortalStudent(opts: { allowMustChange?: boolean } = {}): Promise<StudentSession> {
  const s = await assertStudent();
  if (s.mustChangePassword && !opts.allowMustChange) {
    throw new AuthError("Silakan ganti password Anda terlebih dahulu di halaman Profil.");
  }
  return s;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Validate ids coming from the URL / forms before they reach Postgres (invalid uuid → 404, not 500). */
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);
