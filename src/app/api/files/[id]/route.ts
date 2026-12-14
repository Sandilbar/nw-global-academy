import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { classStudents, mediaAssets, students } from "@/db/schema";
import { getClassScope, getCurrentUser, getStudentOrNull } from "@/lib/auth/session";
import { getStudentAccess, studentAssetPermission } from "@/lib/access";
import { storage } from "@/lib/storage";
import { fileResponse } from "@/lib/serve-file";

const notFound = () => new Response("Not found", { status: 404 });

/**
 * Private file access. Every request is authorised:
 *  - staff: library files → any staff; student submissions/avatars → staff with students.view
 *           and (scope.all_classes OR the student is in one of the tutor's classes)
 *  - student: own uploads, resources of lessons they can open (download only if allowed),
 *             attachments of assignments they can open
 * Unauthorised requests get 404 (no existence oracle).
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const [a] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
  if (!a) return notFound();
  const wantDownload = new URL(req.url).searchParams.get("download") === "1";
  let download = wantDownload;

  if (user.kind === "staff") {
    if (a.purpose === "submission" || a.purpose === "avatar") {
      if (!user.permissions.has("students.view") && !user.permissions.has("submissions.review")) return notFound();
      const scope = await getClassScope(user);
      if (!scope.all) {
        if (!a.uploadedById || !scope.classIds.length) return notFound();
        const rows = await db
          .select({ id: students.id })
          .from(students)
          .innerJoin(classStudents, eq(classStudents.studentId, students.id))
          .where(and(eq(students.userId, a.uploadedById), inArray(classStudents.classId, scope.classIds)))
          .limit(1);
        if (!rows.length) return notFound();
      }
    } else if (user.permissions.size === 0) {
      return notFound();
    }
  } else {
    const s = await getStudentOrNull();
    if (!s) return new Response("Unauthorized", { status: 401 });
    if (a.visibility !== "public") {
      const access = await getStudentAccess(s.student.id);
      const perm = await studentAssetPermission(access, user.id, a);
      if (!perm.allowed) return notFound();
      if (wantDownload && !perm.allowDownload) return new Response("Download tidak diizinkan untuk materi ini.", { status: 403 });
      download = wantDownload && perm.allowDownload;
    }
  }

  const data = await storage().get(a.storageKey);
  if (!data) return notFound();
  return fileResponse(req, data, { mime: a.mimeType, filename: a.originalName, download, cache: "private" });
}
