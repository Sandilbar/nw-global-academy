"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { mediaAssets, students, users } from "@/db/schema";
import { type ActionState, parseForm, runAction, zOptional } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { hashPassword, passwordPolicyError, verifyPassword } from "@/lib/auth/password";
import { rateLimit } from "@/lib/rate-limit";
import { assertPortalStudent, isUuid } from "../_lib/guard";

const profileSchema = z.object({ nickname: zOptional(60), phone: zOptional(30), avatarAssetId: z.string().optional() });

export async function updateStudentProfileAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertPortalStudent();
    const parsed = parseForm(profileSchema, fd);
    if (parsed.error) return parsed.error;
    const [st] = await db.select({ allowPhoneEdit: students.allowPhoneEdit }).from(students).where(eq(students.id, me.student.id)).limit(1);
    const patch: Partial<typeof students.$inferInsert> = { nickname: parsed.data.nickname ?? null, updatedAt: new Date() };
    if (st?.allowPhoneEdit) {
      if (parsed.data.phone && !/^[+0-9 ()-]{6,30}$/.test(parsed.data.phone)) return { ok: false, fieldErrors: { phone: "Nomor tidak valid." }, message: "Periksa kembali isian Anda." };
      patch.phone = parsed.data.phone ?? null;
    }
    const av = parsed.data.avatarAssetId;
    if (av && isUuid(av)) {
      // only the student's own avatar upload may be used
      const [asset] = await db.select({ id: mediaAssets.id, uploadedById: mediaAssets.uploadedById, purpose: mediaAssets.purpose }).from(mediaAssets).where(eq(mediaAssets.id, av)).limit(1);
      if (!asset || asset.uploadedById !== me.id || asset.purpose !== "avatar") return { ok: false, message: "Foto tidak valid." };
      patch.photoUrl = `/api/files/${asset.id}`;
      await db.update(users).set({ avatarUrl: patch.photoUrl }).where(eq(users.id, me.id));
    }
    await db.update(students).set(patch).where(eq(students.id, me.student.id));
    return { ok: true, message: "Profil diperbarui." };
  });
}

const pwSchema = z
  .object({ currentPassword: z.string().min(1, "Wajib diisi.").max(200), newPassword: z.string().min(1, "Wajib diisi.").max(200), confirmPassword: z.string().min(1, "Wajib diisi.") })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ["confirmPassword"], message: "Konfirmasi password tidak sama." });

export async function changeStudentPasswordAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertPortalStudent({ allowMustChange: true });
    const parsed = parseForm(pwSchema, fd);
    if (parsed.error) return parsed.error;
    const rl = await rateLimit(`pw:${me.id}`, 10, 900);
    if (!rl.ok) return { ok: false, message: "Terlalu banyak percobaan. Coba lagi nanti." };
    const [u] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, me.id)).limit(1);
    if (!u?.passwordHash || !(await verifyPassword(parsed.data.currentPassword, u.passwordHash))) return { ok: false, fieldErrors: { currentPassword: "Password saat ini salah." }, message: "Password saat ini salah." };
    const pol = passwordPolicyError(parsed.data.newPassword);
    if (pol) return { ok: false, fieldErrors: { newPassword: pol }, message: pol };
    await db.update(users).set({ passwordHash: await hashPassword(parsed.data.newPassword), mustChangePassword: false, updatedAt: new Date() }).where(eq(users.id, me.id));
    await audit(me, "student.password_change", { entityType: "user", entityId: me.id });
    return { ok: true, message: "Password berhasil diganti." };
  });
}
