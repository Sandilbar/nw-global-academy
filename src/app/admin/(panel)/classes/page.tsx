import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db } from "@/db";
import { classes, levels, programs, tutorAssignments, tutors } from "@/db/schema";
import { getClassScope, hasPermission, requireStaff } from "@/lib/auth/session";
import { buttonClass } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { classScopeWhere } from "../students/_lib/scope";

export const metadata = { title: "Kelas" };

export default async function Classes() {
  const me = await requireStaff("students.view");
  const scope = await getClassScope(me);
  const rows = await db
    .select({ c: classes, program: programs.name, level: levels.name, enrolled: sql<number>`(select count(*)::int from class_students cs where cs.class_id = ${classes.id})`, tutorNames: sql<string>`(select string_agg(t.name, ', ') from tutor_assignments ta join tutors t on t.id = ta.tutor_id where ta.class_id = ${classes.id})` })
    .from(classes).innerJoin(programs, eq(programs.id, classes.programId)).leftJoin(levels, eq(levels.id, classes.levelId))
    .where(classScopeWhere(scope)).orderBy(asc(classes.status), asc(classes.name));
  void tutorAssignments; void tutors;
  return (
    <>
      <PageHeader title="Kelas" description="Kapasitas default 5 siswa per kelas (bisa diubah per kelas)." actions={hasPermission(me, "academics.manage") ? <Link href="/admin/classes/new" className={buttonClass("primary")}><Plus className="size-4" />Tambah kelas</Link> : undefined} />
      {rows.length ? (
        <Card className="overflow-hidden">
          <Table>
            <thead><tr><Th>Kelas</Th><Th>Program</Th><Th>Tutor</Th><Th>Siswa</Th><Th>Status</Th></tr></thead>
            <tbody>
              {rows.map(({ c, program, level, enrolled, tutorNames }) => (
                <tr key={c.id} className="hover:bg-sky-50/40">
                  <Td><Link href={`/admin/classes/${c.id}`} className="font-medium text-navy-900 hover:underline">{c.name}</Link>{c.batch && <span className="block text-xs text-muted">{c.batch}</span>}</Td>
                  <Td className="text-sm">{program}{level && <span className="block text-xs text-muted">{level}</span>}</Td>
                  <Td className="text-sm">{tutorNames ?? "–"}</Td>
                  <Td><Badge tone={enrolled >= c.capacity ? "warning" : "neutral"}>{enrolled}/{c.capacity}</Badge></Td>
                  <Td><StatusBadge status={c.status} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : <EmptyState title="Belum ada kelas" />}
    </>
  );
}
