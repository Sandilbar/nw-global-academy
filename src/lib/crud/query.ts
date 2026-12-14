import "server-only";
import { and, count, eq, ilike, or, type SQL } from "drizzle-orm";
import { getTableColumns } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import type { Entity } from "./registry";
import type { FieldDef, Opt } from "./fields";

export async function listEntity(e: Entity, o: { q?: string; status?: string; limit: number; offset: number }) {
  const cols = getTableColumns(e.table) as Record<string, PgColumn>;
  const conds: (SQL | undefined)[] = [e.scope?.where()];
  const q = o.q?.trim().slice(0, 100);
  if (q && e.search?.length) conds.push(or(...e.search.map((s) => ilike(cols[s], `%${q.replace(/[%_\\]/g, "\\$&")}%`))));
  if (o.status && e.statusFilter?.some((s) => s.value === o.status) && cols.status) conds.push(eq(cols.status, o.status));
  const where = and(...conds);
  const [rows, [{ n }]] = await Promise.all([
    db.select().from(e.table).where(where).orderBy(...e.order()).limit(o.limit).offset(o.offset) as Promise<Record<string, unknown>[]>,
    db.select({ n: count() }).from(e.table).where(where),
  ]);
  return { rows, total: Number(n) };
}

export async function getEntityRow(e: Entity, id: string) {
  const cols = getTableColumns(e.table) as Record<string, PgColumn>;
  const [r] = (await db.select().from(e.table).where(e.scope ? and(eq(cols.id, id), e.scope.where()) : eq(cols.id, id)).limit(1)) as Record<string, unknown>[];
  return r ?? null;
}

export function resolveFields(fields: FieldDef[], opts: Record<string, Opt[]>) {
  return fields.map((f) => ({ ...f, options: f.options ?? (f.optionsKey ? opts[f.optionsKey] ?? [] : undefined) }));
}
