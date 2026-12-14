"use server";
import { randomBytes } from "node:crypto";
import { and, count, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { permissions, rolePermissions, roles, userRoles, users } from "@/db/schema";
import { type ActionState, parseForm, runAction, zEmail, zOptional, zRequired } from "@/lib/actions";
import { assertStaff, destroyAllSessionsForUser } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { audit } from "@/lib/audit";

const tempPassword = () => `Nw${randomBytes(7).toString("base64url").replace(/[-_]/g, "k")}8`;
async function superAdminCount() {
  const [r] = await db.select({ n: count() }).from(userRoles).innerJoin(roles, eq(roles.id, userRoles.roleId)).innerJoin(users, eq(users.id, userRoles.userId)).where(and(eq(roles.key, "super_admin"), eq(users.status, "active")));
  return Number(r.n);
}
async function validRoleIds(ids: string[]) {
  if (!ids.length) return [];
  return (await db.select({ id: roles.id }).from(roles).where(and(inArray(roles.id, ids), ne(roles.key, "student")))).map((r) => r.id);
}

const schema = z.object({ name: zRequired(120, "Nama wajib diisi."), email: zEmail(), phone: zOptional(30) });

export async function createStaffAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("users.manage");
    const parsed = parseForm(schema, fd);
    if (parsed.error) return parsed.error;
    if (!parsed.data.email) return { ok: false, fieldErrors: { email: "Email wajib diisi." }, message: "Email wajib diisi." };
    const roleIds = await validRoleIds(fd.getAll("roles").map(String));
    if (!roleIds.length) return { ok: false, message: "Pilih minimal satu role." };
    const pw = tempPassword();
    const [u] = await db.insert(users).values({ kind: "staff", name: parsed.data.name, email: parsed.data.email, phone: parsed.data.phone, passwordHash: await hashPassword(pw), mustChangePassword: true }).returning({ id: users.id });
    await db.insert(userRoles).values(roleIds.map((roleId) => ({ userId: u.id, roleId })));
    await audit(me, "user.create", { entityType: "user", entityId: u.id, summary: parsed.data.email });
    return { ok: true, message: "Akun staf dibuat.", data: { secrets: [{ label: "Email", value: parsed.data.email }, { label: "Password sementara", value: pw, secret: true }] } };
  });
}

export async function updateStaffAction(id: string, _p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("users.manage");
    const parsed = parseForm(schema.extend({ status: z.enum(["active", "inactive"]) }), fd);
    if (parsed.error) return parsed.error;
    const [u] = await db.select().from(users).where(and(eq(users.id, id), eq(users.kind, "staff"))).limit(1);
    if (!u) return { ok: false, message: "User tidak ditemukan." };
    const roleIds = await validRoleIds(fd.getAll("roles").map(String));
    if (!roleIds.length) return { ok: false, message: "Pilih minimal satu role." };
    const [sa] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, "super_admin")).limit(1);
    const wasSA = (await db.select().from(userRoles).where(and(eq(userRoles.userId, id), eq(userRoles.roleId, sa.id)))).length > 0;
    const willSA = roleIds.includes(sa.id) && parsed.data.status === "active";
    if (wasSA && !willSA && (await superAdminCount()) <= 1) return { ok: false, message: "Tidak bisa menghapus Super Admin aktif terakhir." };
    if (id === me.id && parsed.data.status !== "active") return { ok: false, message: "Anda tidak bisa menonaktifkan akun sendiri." };
    await db.transaction(async (tx) => {
      await tx.update(users).set({ name: parsed.data.name, email: parsed.data.email, phone: parsed.data.phone, status: parsed.data.status, updatedAt: new Date() }).where(eq(users.id, id));
      await tx.delete(userRoles).where(eq(userRoles.userId, id));
      await tx.insert(userRoles).values(roleIds.map((roleId) => ({ userId: id, roleId })));
    });
    if (parsed.data.status !== "active") await destroyAllSessionsForUser(id);
    await audit(me, "user.update", { entityType: "user", entityId: id, summary: u.email ?? u.name, metadata: { roles: roleIds, status: parsed.data.status } });
    return { ok: true, message: "User disimpan." };
  });
}

export async function resetStaffPasswordAction(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("users.manage");
    const [u] = await db.select({ email: users.email }).from(users).where(and(eq(users.id, id), eq(users.kind, "staff"))).limit(1);
    if (!u) return { ok: false, message: "User tidak ditemukan." };
    const pw = tempPassword();
    await db.update(users).set({ passwordHash: await hashPassword(pw), mustChangePassword: true, updatedAt: new Date() }).where(eq(users.id, id));
    await destroyAllSessionsForUser(id);
    await audit(me, "user.password_reset", { entityType: "user", entityId: id, summary: u.email ?? "" });
    return { ok: true, message: "Password direset.", data: { secrets: [{ label: "Password sementara", value: pw, secret: true }] } };
  });
}

export async function saveRoleAction(id: string | null, _p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("users.manage");
    const parsed = parseForm(z.object({ name: zRequired(60, "Nama role wajib diisi."), description: zOptional(300) }), fd);
    if (parsed.error) return parsed.error;
    const perms = fd.getAll("perms").map(String);
    const pRows = perms.length ? await db.select({ id: permissions.id }).from(permissions).where(inArray(permissions.key, perms)) : [];
    let rid = id;
    if (id) {
      const [r] = await db.select().from(roles).where(eq(roles.id, id)).limit(1);
      if (!r) return { ok: false, message: "Role tidak ditemukan." };
      if (r.isSystem) return { ok: false, message: "Role sistem tidak bisa diubah. Buat role kustom." };
      await db.update(roles).set(parsed.data).where(eq(roles.id, id));
    } else {
      const key = `custom_${parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 30)}_${randomBytes(2).toString("hex")}`;
      rid = (await db.insert(roles).values({ ...parsed.data, key }).returning({ id: roles.id }))[0].id;
    }
    await db.transaction(async (tx) => {
      await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, rid!));
      if (pRows.length) await tx.insert(rolePermissions).values(pRows.map((p) => ({ roleId: rid!, permissionId: p.id })));
    });
    await audit(me, id ? "role.update" : "role.create", { entityType: "role", entityId: rid!, summary: parsed.data.name, metadata: { perms } });
    return { ok: true, message: "Role disimpan." };
  });
}
