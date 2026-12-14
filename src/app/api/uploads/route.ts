import { getCurrentUser, getStudentOrNull } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, HttpError, jsonError } from "@/lib/request";
import { saveUpload, UploadError, type MediaCategory } from "@/lib/uploads";

const STAFF_UPLOAD_PERMS = ["media.manage", "learning.manage", "assignments.manage", "academics.manage", "website.manage", "articles.manage", "students.manage"] as const;
const STUDENT_SUBMISSION_EXTS = ["pdf", "doc", "docx", "ppt", "pptx", "jpg", "jpeg", "png", "webp", "mp3", "m4a", "wav", "txt"];

/**
 * POST multipart/form-data:
 *   file        (required)
 *   purpose     'library' | 'submission' | 'avatar'      (students: submission|avatar only)
 *   visibility  'public' | 'private'                     (staff only; students always private)
 *   category    optional override, e.g. 'worksheet'
 *   displayName optional
 * → 201 { asset: { id, url, displayName, mimeType, sizeBytes, category, visibility } }
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getCurrentUser();
    if (!user) throw new HttpError(401, "Silakan login terlebih dahulu.");
    const rl = await rateLimit(`upload:${user.id}`, 60, 600);
    if (!rl.ok) throw new HttpError(429, "Terlalu banyak unggahan. Coba lagi nanti.");

    const form = await req.formData();
    const file = form.get("file") as File | null;
    const purpose = String(form.get("purpose") || "library");
    const displayName = (form.get("displayName") as string | null) || undefined;
    const categoryOverride = (form.get("category") as MediaCategory | null) || undefined;

    let asset;
    if (user.kind === "staff") {
      if (!STAFF_UPLOAD_PERMS.some((p) => user.permissions.has(p))) throw new HttpError(403, "Anda tidak memiliki izin mengunggah file.");
      const visibility = form.get("visibility") === "public" ? "public" : "private";
      asset = await saveUpload(file as File, {
        uploadedById: user.id,
        visibility,
        purpose: purpose === "avatar" ? "avatar" : "library",
        displayName,
        categoryOverride: categoryOverride === "worksheet" ? "worksheet" : undefined,
      });
      await audit(user, "media.upload", { entityType: "media_asset", entityId: asset.id, summary: asset.displayName });
    } else {
      const s = await getStudentOrNull();
      if (!s) throw new HttpError(401, "Silakan login terlebih dahulu.");
      if (purpose !== "submission" && purpose !== "avatar") throw new HttpError(403, "Tujuan unggahan tidak diizinkan.");
      asset = await saveUpload(file as File, {
        uploadedById: user.id,
        visibility: "private",
        purpose,
        displayName,
        allowedExts: purpose === "avatar" ? ["jpg", "jpeg", "png", "webp"] : STUDENT_SUBMISSION_EXTS,
        maxBytes: (purpose === "avatar" ? 3 : 15) * 1024 * 1024,
      });
    }
    const { id, url, displayName: dn, mimeType, sizeBytes, category, visibility } = asset;
    return Response.json({ asset: { id, url, displayName: dn, mimeType, sizeBytes, category, visibility } }, { status: 201 });
  } catch (e) {
    if (e instanceof UploadError) return Response.json({ error: e.message }, { status: 400 });
    return jsonError(e);
  }
}
