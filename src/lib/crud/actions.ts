"use server";
import { and, eq } from "drizzle-orm";
import { getTableColumns } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { type ActionState, runAction } from "@/lib/actions";
import { assertStaff } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { getEntity } from "./registry";
import { parseFields } from "./parse";

const UUID = /^[0-9a-f-]{36}$/i;

export async function saveEntityAction(key: string, id: string | null, _p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const e = getEntity(key);
    if (!e || e.readOnly) return { ok: false, message: "Tidak diizinkan." };
    const me = await assertStaff(e.perm);
    if (id && !UUID.test(id)) return { ok: false, message: "Data tidak ditemukan." };
    if (!id && e.noCreate) return { ok: false, message: "Tidak diizinkan." };
    const opts = (await e.loadOptions?.()) ?? {};
    const { values, errors } = parseFields(e.fields, fd, opts);
    if (Object.keys(errors).length) return { ok: false, message: "Periksa kembali isian yang ditandai.", fieldErrors: errors };
    const msg = await e.beforeSave?.(values, id);
    if (msg) return { ok: false, message: msg };
    const cols = getTableColumns(e.table) as Record<string, PgColumn>;
    const row: Record<string, unknown> = { ...(e.scope?.values ?? {}) };
    for (const f of e.fields) if (!f.virtual && f.name in cols) row[f.name] = values[f.name];
    if ("updatedAt" in cols) row.updatedAt = new Date();
    if (!id && "createdById" in cols) row.createdById = me.id;
    const idCol = cols.id;
    let savedId = id;
    if (id) {
      const where = e.scope ? and(eq(idCol, id), e.scope.where()) : eq(idCol, id);
      const r = await db.update(e.table).set(row).where(where).returning({ id: idCol });
      if (!r.length) return { ok: false, message: "Data tidak ditemukan." };
    } else {
      const [r] = (await db.insert(e.table).values(row).returning({ id: idCol })) as { id: string }[];
      savedId = r.id;
    }
    await e.afterSave?.(savedId!, values, fd);
    await audit(me, `${key}.${id ? "update" : "create"}`, { entityType: key, entityId: savedId!, summary: String(values.title ?? values.name ?? values.question ?? values.label ?? "") });
    return { ok: true, message: id ? "Perubahan disimpan." : `${e.singular[0].toUpperCase()}${e.singular.slice(1)} ditambahkan.`, data: { id: savedId } };
  });
}

export async function deleteEntityAction(key: string, id: string): Promise<ActionState> {
  return runAction(async () => {
    const e = getEntity(key);
    if (!e || e.readOnly || e.noDelete || !UUID.test(id)) return { ok: false, message: "Tidak diizinkan." };
    const me = await assertStaff(e.perm);
    const cols = getTableColumns(e.table) as Record<string, PgColumn>;
    const where = e.scope ? and(eq(cols.id, id), e.scope.where()) : eq(cols.id, id);
    const r = await db.delete(e.table).where(where).returning({ id: cols.id });
    if (!r.length) return { ok: false, message: "Data tidak ditemukan." };
    await audit(me, `${key}.delete`, { entityType: key, entityId: id });
    return { ok: true, message: "Data dihapus." };
  });
}
