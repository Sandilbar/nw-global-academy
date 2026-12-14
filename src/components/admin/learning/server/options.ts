import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { classes, courses, lessons, levels, modules, programs } from "@/db/schema";
import { classesScopeSql, coursesScopeSql, type LearningScope } from "./scope";

/** Option lists for selects (small, serialisable shapes for client components). */

export async function loadProgramsAndLevels() {
  const [p, l] = await Promise.all([
    db.select({ id: programs.id, name: programs.name }).from(programs).orderBy(asc(programs.sortOrder), asc(programs.name)),
    db.select({ id: levels.id, programId: levels.programId, name: levels.name }).from(levels).orderBy(asc(levels.sortOrder), asc(levels.name)),
  ]);
  return { programs: p, levels: l };
}

export type CourseOpt = { id: string; title: string; programId: string; levelId: string | null; status: string; label: string };

/** Courses (optionally restricted to the user's scope), labelled "Title · Program / Level". */
export async function loadCourseOptions(scope?: LearningScope): Promise<CourseOpt[]> {
  const rows = await db
    .select({
      id: courses.id,
      title: courses.title,
      programId: courses.programId,
      levelId: courses.levelId,
      status: courses.status,
      programName: programs.name,
      levelName: levels.name,
    })
    .from(courses)
    .innerJoin(programs, eq(programs.id, courses.programId))
    .leftJoin(levels, eq(levels.id, courses.levelId))
    .where(scope ? coursesScopeSql(scope) : undefined)
    .orderBy(asc(programs.sortOrder), asc(courses.sortOrder), asc(courses.title));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    programId: r.programId,
    levelId: r.levelId,
    status: r.status,
    label: `${r.title} · ${r.programName}${r.levelName ? ` / ${r.levelName}` : ""}${r.status !== "published" ? ` (${r.status})` : ""}`,
  }));
}

export type ModuleOpt = { id: string; courseId: string; title: string };
export async function loadModuleOptions(courseIds: string[]): Promise<ModuleOpt[]> {
  if (!courseIds.length) return [];
  return db
    .select({ id: modules.id, courseId: modules.courseId, title: modules.title })
    .from(modules)
    .where(inArray(modules.courseId, courseIds))
    .orderBy(asc(modules.sortOrder), asc(modules.title));
}

export type LessonOpt = { id: string; courseId: string; moduleId: string; title: string };
export async function loadLessonOptions(courseIds: string[]): Promise<LessonOpt[]> {
  if (!courseIds.length) return [];
  return db
    .select({ id: lessons.id, courseId: lessons.courseId, moduleId: lessons.moduleId, title: lessons.title })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .where(inArray(lessons.courseId, courseIds))
    .orderBy(asc(modules.sortOrder), asc(lessons.sortOrder));
}

export type ClassOpt = { id: string; name: string; programId: string; levelId: string | null; status: string };
/** Classes visible to the user (tutors: only their classes). */
export async function loadClassOptions(scope: LearningScope): Promise<ClassOpt[]> {
  return db
    .select({ id: classes.id, name: classes.name, programId: classes.programId, levelId: classes.levelId, status: classes.status })
    .from(classes)
    .where(classesScopeSql(scope))
    .orderBy(asc(classes.name));
}
