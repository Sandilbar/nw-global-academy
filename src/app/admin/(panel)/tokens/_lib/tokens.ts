import "server-only";
import { and, eq, gt, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { accessTokens, classes, levels, programs, students } from "@/db/schema";
import { generateActivationToken } from "@/lib/auth/activation-tokens";
import { audit, logTokenEvent } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth/session";
import type { IssuedTokenView } from "@/components/admin/academic/token-results";

export type TokenDisplayStatus = "active" | "used" | "revoked" | "expired";

export function tokenStatus(t: { status: string; expiresAt: Date | null }, now = new Date()): TokenDisplayStatus {
  if (t.status === "active" && t.expiresAt && t.expiresAt <= now) return "expired";
  return t.status as TokenDisplayStatus;
}

/** status 'active' AND not expired */
export const usableTokenWhere = () => and(eq(accessTokens.status, "active"), or(isNull(accessTokens.expiresAt), gt(accessTokens.expiresAt, sql`now()`)));
/** status 'active' but past expiresAt */
export const expiredTokenWhere = () => and(eq(accessTokens.status, "active"), lte(accessTokens.expiresAt, sql`now()`));

export type TokenTarget = { studentId: string; programId: string | null; levelId: string | null; classId: string | null };

export const MAX_TOKENS_PER_RUN = 500;

/**
 * Create one activation token per target (in ONE transaction). With `replace`, the targets' active
 * tokens are revoked first. Raw tokens are returned to the caller exactly once and never stored.
 */
export async function issueTokens(
  me: SessionUser,
  targets: TokenTarget[],
  opts: { expiresAt: Date | null; batch: string | null; replace: boolean; event?: "created" | "regenerated"; replacedHint?: string },
): Promise<IssuedTokenView[]> {
  if (!targets.length) return [];
  const studentIds = targets.map((t) => t.studentId);
  const generated = targets.map((t) => ({ t, g: generateActivationToken() }));

  const { inserted, revoked } = await db.transaction(async (tx) => {
    let revoked: { id: string; studentId: string }[] = [];
    if (opts.replace) {
      revoked = await tx
        .update(accessTokens)
        .set({ status: "revoked", revokedAt: new Date(), revokedById: me.id })
        .where(and(inArray(accessTokens.studentId, studentIds), eq(accessTokens.status, "active")))
        .returning({ id: accessTokens.id, studentId: accessTokens.studentId });
    }
    const inserted = await tx
      .insert(accessTokens)
      .values(
        generated.map(({ t, g }) => ({
          tokenHash: g.hash,
          tokenHint: g.hint,
          studentId: t.studentId,
          programId: t.programId,
          levelId: t.levelId,
          classId: t.classId,
          batch: opts.batch,
          expiresAt: opts.expiresAt,
          createdById: me.id,
        })),
      )
      .returning({ id: accessTokens.id, studentId: accessTokens.studentId, tokenHash: accessTokens.tokenHash });
    return { inserted, revoked };
  });

  // names for the result dialog / CSV
  const pIds = [...new Set(targets.map((t) => t.programId).filter(Boolean))] as string[];
  const lIds = [...new Set(targets.map((t) => t.levelId).filter(Boolean))] as string[];
  const cIds = [...new Set(targets.map((t) => t.classId).filter(Boolean))] as string[];
  const [sRows, pRows, lRows, cRows] = await Promise.all([
    db.select({ id: students.id, code: students.studentCode, name: students.fullName }).from(students).where(inArray(students.id, studentIds)),
    pIds.length ? db.select({ id: programs.id, name: programs.name }).from(programs).where(inArray(programs.id, pIds)) : [],
    lIds.length ? db.select({ id: levels.id, name: levels.name }).from(levels).where(inArray(levels.id, lIds)) : [],
    cIds.length ? db.select({ id: classes.id, name: classes.name }).from(classes).where(inArray(classes.id, cIds)) : [],
  ]);
  const sMap = new Map(sRows.map((r) => [r.id, r]));
  const name = (rows: { id: string; name: string }[], id: string | null) => (id ? (rows.find((r) => r.id === id)?.name ?? null) : null);
  const idByHash = new Map(inserted.map((r) => [r.tokenHash, r.id]));

  const issued: IssuedTokenView[] = generated.map(({ t, g }) => ({
    tokenId: idByHash.get(g.hash)!,
    studentId: t.studentId,
    studentCode: sMap.get(t.studentId)?.code ?? "",
    fullName: sMap.get(t.studentId)?.name ?? "",
    program: name(pRows, t.programId),
    level: name(lRows, t.levelId),
    className: name(cRows, t.classId),
    token: g.token,
    expiresAt: opts.expiresAt ? opts.expiresAt.toISOString() : null,
    batch: opts.batch,
  }));

  for (const r of revoked) await logTokenEvent("revoked", { tokenId: r.id, studentId: r.studentId, actorUserId: me.id, detail: "Diganti token baru" });
  for (const i of issued)
    await logTokenEvent(opts.event ?? "created", {
      tokenId: i.tokenId,
      studentId: i.studentId,
      actorUserId: me.id,
      detail: [opts.batch ? `Batch: ${opts.batch}` : null, opts.replacedHint ? `Menggantikan …${opts.replacedHint}` : null].filter(Boolean).join(" · ") || undefined,
    });
  await audit(me, opts.event === "regenerated" ? "token.regenerate" : "token.create", {
    entityType: issued.length === 1 ? "student" : "access_token",
    entityId: issued.length === 1 ? issued[0].studentId : undefined,
    summary:
      issued.length === 1
        ? `Token aktivasi untuk ${issued[0].fullName} (${issued[0].studentCode}) …${issued[0].token.slice(-4)}`
        : `${issued.length} token aktivasi dibuat${opts.batch ? ` (batch ${opts.batch})` : ""}`,
    metadata: { count: issued.length, revoked: revoked.length, batch: opts.batch, expiresAt: opts.expiresAt?.toISOString() ?? null },
  });
  return issued;
}
