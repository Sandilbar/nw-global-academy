import Link from "next/link";
import { and, asc, count, desc, eq, isNotNull, isNull, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { accessTokens, classes, programs, students } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { getPage, sp } from "@/lib/pagination";
import { buttonClass } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm";
import { Card, EmptyState, PageHeader, Pagination, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { TokenGenerator } from "@/components/admin/academic/token-generator";
import { formatDate, formatDateTime } from "@/lib/utils";
import { expiredTokenWhere, tokenStatus, usableTokenWhere } from "./_lib/tokens";
import { generateTokensAction, revokeTokenAction } from "../students/_lib/actions";

export const metadata = { title: "Token aktivasi" };

export default async function Tokens({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("tokens.manage");
  const s = await searchParams;
  const status = sp(s, "status") ?? "";
  const batch = sp(s, "batch") ?? "";
  const { page, perPage, offset } = getPage(s, 30);
  const conds: (SQL | undefined)[] = [];
  if (status === "active") conds.push(usableTokenWhere());
  else if (status === "expired") conds.push(expiredTokenWhere());
  else if (status === "used" || status === "revoked") conds.push(eq(accessTokens.status, status));
  if (batch) conds.push(eq(accessTokens.batch, batch));
  const where = and(...conds);
  const [rows, [{ n }], studs, cls, batches, progs] = await Promise.all([
    db.select({ t: accessTokens, name: students.fullName, code: students.studentCode }).from(accessTokens).innerJoin(students, eq(students.id, accessTokens.studentId)).where(where).orderBy(desc(accessTokens.createdAt)).limit(perPage).offset(offset),
    db.select({ n: count() }).from(accessTokens).where(where),
    db.select({ value: students.id, label: students.fullName, code: students.studentCode }).from(students).where(and(isNull(students.userId), eq(students.status, "active"))).orderBy(asc(students.fullName)),
    db.select({ value: classes.id, label: classes.name }).from(classes).orderBy(asc(classes.name)),
    db.selectDistinct({ value: classes.batch }).from(classes).where(isNotNull(classes.batch)),
    db.select({ value: programs.id, label: programs.name }).from(programs).orderBy(asc(programs.sortOrder)),
  ]);
  const tokenBatches = await db.selectDistinct({ b: accessTokens.batch }).from(accessTokens).where(isNotNull(accessTokens.batch));
  return (
    <>
      <PageHeader
        title="Token aktivasi"
        description="Token disimpan dalam bentuk hash — token asli hanya tampil sekali saat dibuat."
        actions={<TokenGenerator action={generateTokensAction} triggerVariant="primary" triggerSize="md" students={studs.map((x) => ({ value: x.value, label: `${x.label} (${x.code})` }))} classes={cls} batches={batches.map((b) => ({ value: b.value!, label: b.value! }))} programs={progs} />}
      />
      <form className="mb-4 flex flex-wrap gap-2">
        <select name="status" defaultValue={status} className="h-10 rounded-xl border border-line-strong bg-white px-3 text-sm"><option value="">Semua status</option><option value="active">Aktif</option><option value="used">Sudah dipakai</option><option value="expired">Kedaluwarsa</option><option value="revoked">Dicabut</option></select>
        <select name="batch" defaultValue={batch} className="h-10 rounded-xl border border-line-strong bg-white px-3 text-sm"><option value="">Semua batch</option>{tokenBatches.map((b) => <option key={b.b} value={b.b!}>{b.b}</option>)}</select>
        <button className={buttonClass("secondary", "md", "h-10")}>Terapkan</button>
      </form>
      {rows.length ? (
        <Card className="overflow-hidden">
          <Table>
            <thead><tr><Th>Siswa</Th><Th>Token</Th><Th>Status</Th><Th>Batch</Th><Th>Dibuat</Th><Th>Berlaku s/d</Th><Th /></tr></thead>
            <tbody>
              {rows.map(({ t, name, code }) => {
                const st = tokenStatus(t);
                return (
                  <tr key={t.id}>
                    <Td><Link href={`/admin/students/${t.studentId}`} className="font-medium text-navy-900 hover:underline">{name}</Link><span className="block font-mono text-xs text-muted">{code}</span></Td>
                    <Td className="font-mono text-sm">NWG-…{t.tokenHint}</Td>
                    <Td><StatusBadge status={st} /></Td>
                    <Td className="text-sm">{t.batch ?? "–"}</Td>
                    <Td className="text-sm">{formatDateTime(t.createdAt)}</Td>
                    <Td className="text-sm">{t.usedAt ? `Dipakai ${formatDate(t.usedAt)}` : t.expiresAt ? formatDate(t.expiresAt) : "Tanpa batas"}</Td>
                    <Td>{st === "active" && <ConfirmAction action={revokeTokenAction.bind(null, t.id)} label="Cabut" title="Cabut token?" description="Token tidak dapat dipakai lagi." variant="ghost" size="sm" />}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>
      ) : <EmptyState title="Belum ada token" description="Buat token untuk siswa yang belum mengaktifkan akun." />}
      <div className="mt-4"><Pagination page={page} perPage={perPage} total={Number(n)} basePath="/admin/tokens" params={{ status, batch }} /></div>
    </>
  );
}
