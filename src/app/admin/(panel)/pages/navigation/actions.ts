"use server";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { navigationItems } from "@/db/schema";
import { assertStaff } from "@/lib/auth/session";
import { type ActionState, parseForm, runAction, zBool, zRequired } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { assertOneOf, assertUuid, isSafeHref, moveInOrder, revalidatePublic } from "@/components/admin/cms/server";

const LOCATIONS = ["header", "footer_explore"] as const;

const schema = z.object({
  location: z.enum(LOCATIONS, "Lokasi menu tidak valid."),
  label: zRequired(60, "Label menu wajib diisi."),
  href: zRequired(500, "Tautan wajib diisi.").refine(isSafeHref, "Tautan harus diawali /, #, https://, mailto: atau tel:."),
  enabled: zBool(),
  openInNewTab: zBool(),
});

function done() {
  revalidatePublic("layout");
  revalidatePublic("/admin/pages/navigation");
}

export async function createNavItem(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("website.manage");
    const parsed = parseForm(schema, fd);
    if (parsed.error) return parsed.error;
    const [{ next }] = await db
      .select({ next: sql<number>`coalesce(max(${navigationItems.sortOrder}) + 1, 0)::int` })
      .from(navigationItems)
      .where(eq(navigationItems.location, parsed.data.location));
    const [row] = await db.insert(navigationItems).values({ ...parsed.data, sortOrder: next }).returning({ id: navigationItems.id });
    await audit(me, "navigation.create", { entityType: "navigation_item", entityId: row.id, summary: `${parsed.data.label} → ${parsed.data.href}`, metadata: { location: parsed.data.location } });
    done();
    return { ok: true, message: "Menu ditambahkan." };
  });
}

export async function updateNavItem(id: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("website.manage");
    assertUuid(id);
    const parsed = parseForm(schema, fd);
    if (parsed.error) return parsed.error;
    const [cur] = await db.select().from(navigationItems).where(eq(navigationItems.id, id)).limit(1);
    if (!cur) return { ok: false, message: "Menu tidak ditemukan." };
    let sortOrder = cur.sortOrder;
    if (cur.location !== parsed.data.location) {
      const [{ next }] = await db
        .select({ next: sql<number>`coalesce(max(${navigationItems.sortOrder}) + 1, 0)::int` })
        .from(navigationItems)
        .where(eq(navigationItems.location, parsed.data.location));
      sortOrder = next;
    }
    await db.update(navigationItems).set({ ...parsed.data, sortOrder }).where(eq(navigationItems.id, id));
    await audit(me, "navigation.update", { entityType: "navigation_item", entityId: id, summary: `${parsed.data.label} → ${parsed.data.href}`, metadata: { location: parsed.data.location } });
    done();
    return { ok: true, message: "Menu disimpan." };
  });
}

export async function toggleNavItem(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("website.manage");
    assertUuid(id);
    const [cur] = await db.select().from(navigationItems).where(eq(navigationItems.id, id)).limit(1);
    if (!cur) return { ok: false, message: "Menu tidak ditemukan." };
    await db.update(navigationItems).set({ enabled: !cur.enabled }).where(eq(navigationItems.id, id));
    await audit(me, "navigation.update", { entityType: "navigation_item", entityId: id, summary: `${cur.enabled ? "Menyembunyikan" : "Menampilkan"} menu ${cur.label}` });
    done();
    return { ok: true, message: cur.enabled ? "Menu disembunyikan." : "Menu ditampilkan." };
  });
}

export async function moveNavItem(id: string, dir: "up" | "down"): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("website.manage");
    assertUuid(id);
    assertOneOf(dir, ["up", "down"] as const);
    const [cur] = await db.select().from(navigationItems).where(eq(navigationItems.id, id)).limit(1);
    if (!cur) return { ok: false, message: "Menu tidak ditemukan." };
    const moved = await db.transaction(async (tx) => {
      const all = await tx
        .select({ id: navigationItems.id, sortOrder: navigationItems.sortOrder })
        .from(navigationItems)
        .where(eq(navigationItems.location, cur.location))
        .orderBy(asc(navigationItems.sortOrder), asc(navigationItems.label));
      return moveInOrder(
        all.map((r) => r.id),
        new Map(all.map((r) => [r.id, r.sortOrder])),
        id,
        dir,
        (rowId, sortOrder) => tx.update(navigationItems).set({ sortOrder }).where(and(eq(navigationItems.id, rowId))),
      );
    });
    if (!moved) return { ok: false, message: "Menu sudah berada di ujung daftar." };
    await audit(me, "navigation.reorder", { entityType: "navigation_item", entityId: id, summary: `Urutan menu ${cur.label} (${dir === "up" ? "naik" : "turun"})` });
    done();
    return { ok: true, message: "Urutan menu diperbarui." };
  });
}

export async function deleteNavItem(id: string): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("website.manage");
    assertUuid(id);
    const [cur] = await db.delete(navigationItems).where(eq(navigationItems.id, id)).returning();
    if (!cur) return { ok: false, message: "Menu tidak ditemukan." };
    await audit(me, "navigation.delete", { entityType: "navigation_item", entityId: id, summary: `${cur.label} → ${cur.href}`, metadata: { location: cur.location } });
    done();
    return { ok: true, message: "Menu dihapus." };
  });
}
