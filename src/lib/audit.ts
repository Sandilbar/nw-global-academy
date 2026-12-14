import "server-only";
import { db } from "@/db";
import { activityLogs, auditLogs, tokenLogs } from "@/db/schema";
import { clientIp } from "@/lib/request";
import type { SessionUser } from "@/lib/auth/session";

/** Append to the audit trail. Never throws (auditing must not break the user flow). */
export async function audit(
  actor: Pick<SessionUser, "id" | "name"> | null,
  action: string,
  opts: { entityType?: string; entityId?: string; summary?: string; metadata?: Record<string, unknown> } = {},
) {
  try {
    await db.insert(auditLogs).values({
      actorUserId: actor?.id ?? null,
      actorName: actor?.name ?? null,
      action,
      entityType: opts.entityType,
      entityId: opts.entityId,
      summary: opts.summary,
      metadata: opts.metadata,
      ip: await clientIp().catch(() => null),
    });
  } catch (e) {
    console.error("audit failed", e);
  }
}

export async function logTokenEvent(
  event: "created" | "regenerated" | "activated" | "revoked" | "expired" | "activation_failed",
  opts: { tokenId?: string | null; studentId?: string | null; actorUserId?: string | null; detail?: string },
) {
  try {
    await db.insert(tokenLogs).values({
      event,
      tokenId: opts.tokenId ?? null,
      studentId: opts.studentId ?? null,
      actorUserId: opts.actorUserId ?? null,
      detail: opts.detail,
      ip: await clientIp().catch(() => null),
    });
  } catch (e) {
    console.error("token log failed", e);
  }
}

export async function logActivity(
  studentId: string,
  type: "login" | "lesson_viewed" | "lesson_completed" | "assignment_submitted" | "assessment_submitted" | "profile_updated",
  opts: { userId?: string; entityType?: string; entityId?: string; description?: string } = {},
) {
  try {
    await db.insert(activityLogs).values({ studentId, type, ...opts });
  } catch (e) {
    console.error("activity log failed", e);
  }
}
