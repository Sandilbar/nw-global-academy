import "server-only";
import { sql } from "drizzle-orm";
import type { Tx } from "@/db";
import { todayWita } from "./helpers";

const LOCK_KEY = 7_420_261; // pg advisory lock id for student-code allocation

/**
 * Next free student code `NWG-<YEAR>-<0001>` (WITA year). Takes a transaction-scoped advisory lock,
 * so concurrent creations are serialised and never collide (the unique index is the final guard).
 */
export async function nextStudentCode(tx: Tx): Promise<string> {
  await tx.execute(sql`select pg_advisory_xact_lock(${LOCK_KEY})`);
  const year = todayWita().slice(0, 4);
  const prefix = `NWG-${year}-`;
  const rows = await tx.execute(
    sql`select coalesce(max(substring(student_code from ${"^NWG-" + year + "-([0-9]+)$"})::int), 0) as n from students where student_code like ${prefix + "%"}`,
  );
  const n = Number((rows as unknown as { n: number | string }[])[0]?.n ?? 0) + 1;
  return `${prefix}${String(n).padStart(4, "0")}`;
}
