import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

/**
 * Fixed-window rate limiter stored in Postgres (consistent across serverless instances).
 * Returns { ok, remaining, retryAfterSec }. Call `hit` BEFORE doing the expensive/sensitive work.
 */
export async function rateLimit(key: string, limit: number, windowSec: number) {
  const now = new Date();
  const reset = new Date(now.getTime() + windowSec * 1000);
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, resetAt: reset })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.resetAt} < now() then 1 else ${rateLimits.count} + 1 end`,
        resetAt: sql`case when ${rateLimits.resetAt} < now() then ${reset.toISOString()}::timestamptz else ${rateLimits.resetAt} end`,
      },
    })
    .returning();
  const ok = row.count <= limit;
  return {
    ok,
    remaining: Math.max(0, limit - row.count),
    retryAfterSec: Math.max(1, Math.ceil((row.resetAt.getTime() - now.getTime()) / 1000)),
  };
}

export async function resetRateLimit(key: string) {
  await db.delete(rateLimits).where(sql`${rateLimits.key} = ${key}`);
}
