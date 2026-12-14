import "server-only";
import { and, asc, count, desc, eq, gte, inArray, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  announcements,
  assessmentAttempts,
  assessmentQuestions,
  assignmentSubmissions,
  classes,
  courses,
  lessonProgress,
  lessons,
  levels,
  modules,
  programs,
  schedules,
  studentEnrollments,
  tutorAssignments,
  tutors,
} from "@/db/schema";
import {
  listAccessibleAssessments,
  listAccessibleAssignments,
  listVisibleLessonIds,
  type StudentAccess,
} from "@/lib/access";
import { logActivity } from "@/lib/audit";
import { percent } from "@/lib/utils";

/* ------------------------------------------------------------------ enrollments & tutors */

export type TutorInfo = { name: string; honorific: string | null; photoUrl: string | null; role: "lead" | "assistant" };

export type EnrollmentInfo = {
  id: string;
  status: "active" | "completed" | "suspended" | "cancelled";
  startDate: string | null;
  endDate: string | null;
  programId: string;
  programName: string;
  levelId: string | null;
  levelName: string | null;
  classId: string | null;
  className: string | null;
  scheduleNote: string | null;
  location: string | null;
  tutors: TutorInfo[];
};

export const tutorDisplayName = (t: { honorific: string | null; name: string }) => [t.honorific, t.name].filter(Boolean).join(" ");

/** Tutors (public profile fields only) of the given classes. */
export async function getTutorsByClass(classIds: string[]): Promise<Map<string, TutorInfo[]>> {
  const map = new Map<string, TutorInfo[]>();
  const ids = [...new Set(classIds)];
  if (!ids.length) return map;
  const rows = await db
    .select({
      classId: tutorAssignments.classId,
      role: tutorAssignments.role,
      name: tutors.name,
      honorific: tutors.honorific,
      photoUrl: tutors.photoUrl,
    })
    .from(tutorAssignments)
    .innerJoin(tutors, eq(tutors.id, tutorAssignments.tutorId))
    .where(and(inArray(tutorAssignments.classId, ids), eq(tutors.status, "active")))
    .orderBy(sql`case when ${tutorAssignments.role} = 'lead' then 0 else 1 end`, asc(tutors.sortOrder), asc(tutors.name));
  for (const r of rows) {
    const list = map.get(r.classId) ?? [];
    list.push({ name: r.name, honorific: r.honorific, photoUrl: r.photoUrl, role: r.role });
    map.set(r.classId, list);
  }
  return map;
}

/** The student's enrolments (active first) with program/level/class names and class tutors. */
export async function getEnrollments(studentId: string, opts: { activeOnly?: boolean } = {}): Promise<EnrollmentInfo[]> {
  const rows = await db
    .select({
      id: studentEnrollments.id,
      status: studentEnrollments.status,
      startDate: studentEnrollments.startDate,
      endDate: studentEnrollments.endDate,
      programId: studentEnrollments.programId,
      programName: programs.name,
      levelId: studentEnrollments.levelId,
      levelName: levels.name,
      classId: studentEnrollments.classId,
      className: classes.name,
      scheduleNote: classes.scheduleNote,
      location: classes.location,
    })
    .from(studentEnrollments)
    .innerJoin(programs, eq(programs.id, studentEnrollments.programId))
    .leftJoin(levels, eq(levels.id, studentEnrollments.levelId))
    .leftJoin(classes, eq(classes.id, studentEnrollments.classId))
    .where(and(eq(studentEnrollments.studentId, studentId), opts.activeOnly ? eq(studentEnrollments.status, "active") : undefined))
    .orderBy(sql`case when ${studentEnrollments.status} = 'active' then 0 else 1 end`, desc(studentEnrollments.createdAt));
  const tutorMap = await getTutorsByClass(rows.map((r) => r.classId).filter((x): x is string => !!x));
  return rows.map((r) => ({ ...r, tutors: r.classId ? (tutorMap.get(r.classId) ?? []) : [] }));
}

/** The enrolment that grants access to a course (same program, level match when the course has a level). */
export function enrollmentForCourse<T extends { programId: string; levelId: string | null; status: string }>(
  enrollments: T[],
  course: { programId: string; levelId: string | null },
): T | null {
  const active = enrollments.filter((e) => e.status === "active" && e.programId === course.programId);
  if (course.levelId) return active.find((e) => e.levelId === course.levelId) ?? null;
  return active[0] ?? null;
}

/* ------------------------------------------------------------------ lessons & progress */

export type CourseProgress = { lessonIds: string[]; total: number; completed: number; percent: number };

/** Visible lessons (in reading order) + completion counts per course. Uses the shared access rules. */
export async function getCourseProgress(access: StudentAccess, courseIds: string[]): Promise<Map<string, CourseProgress>> {
  const lists = await Promise.all(courseIds.map((id) => listVisibleLessonIds(access, id)));
  const all = lists.flat();
  const done = new Set<string>();
  if (all.length) {
    const rows = await db
      .select({ lessonId: lessonProgress.lessonId })
      .from(lessonProgress)
      .where(and(eq(lessonProgress.studentId, access.studentId), eq(lessonProgress.status, "completed"), inArray(lessonProgress.lessonId, all)));
    for (const r of rows) done.add(r.lessonId);
  }
  const map = new Map<string, CourseProgress>();
  courseIds.forEach((id, i) => {
    const ids = lists[i];
    const completed = ids.filter((l) => done.has(l)).length;
    map.set(id, { lessonIds: ids, total: ids.length, completed, percent: percent(completed, ids.length) });
  });
  return map;
}

export type LessonProgressInfo = { status: "in_progress" | "completed"; lastViewedAt: Date; completedAt: Date | null };

export async function getLessonProgressMap(studentId: string, lessonIds: string[]): Promise<Map<string, LessonProgressInfo>> {
  const map = new Map<string, LessonProgressInfo>();
  if (!lessonIds.length) return map;
  const rows = await db
    .select({ lessonId: lessonProgress.lessonId, status: lessonProgress.status, lastViewedAt: lessonProgress.lastViewedAt, completedAt: lessonProgress.completedAt })
    .from(lessonProgress)
    .where(and(eq(lessonProgress.studentId, studentId), inArray(lessonProgress.lessonId, lessonIds)));
  for (const r of rows) map.set(r.lessonId, { status: r.status, lastViewedAt: r.lastViewedAt, completedAt: r.completedAt });
  return map;
}

/** Where to continue: last viewed incomplete lesson, else the first incomplete one (ids must be visible & ordered). */
export async function getContinueLesson(
  studentId: string,
  orderedVisibleIds: string[],
): Promise<{ lessonId: string; mode: "continue" | "next" | "start" } | null> {
  if (!orderedVisibleIds.length) return null;
  const visible = new Set(orderedVisibleIds);
  const rows = await db
    .select({ lessonId: lessonProgress.lessonId, status: lessonProgress.status })
    .from(lessonProgress)
    .where(and(eq(lessonProgress.studentId, studentId), inArray(lessonProgress.lessonId, orderedVisibleIds)))
    .orderBy(desc(lessonProgress.lastViewedAt));
  const last = rows.find((r) => r.status === "in_progress" && visible.has(r.lessonId));
  if (last) return { lessonId: last.lessonId, mode: "continue" };
  const completed = new Set(rows.filter((r) => r.status === "completed").map((r) => r.lessonId));
  const next = orderedVisibleIds.find((id) => !completed.has(id));
  if (next) return { lessonId: next, mode: rows.length ? "next" : "start" };
  return null;
}

export type LessonCard = {
  id: string;
  title: string;
  durationMinutes: number | null;
  publishAt: Date | null;
  createdAt: Date;
  courseId: string;
  courseTitle: string;
  moduleTitle: string;
};

/** Display data for lessons the caller ALREADY verified as visible. */
export async function getLessonCards(ids: string[], opts: { latest?: number } = {}): Promise<LessonCard[]> {
  if (!ids.length) return [];
  const q = db
    .select({
      id: lessons.id,
      title: lessons.title,
      durationMinutes: lessons.durationMinutes,
      publishAt: lessons.publishAt,
      createdAt: lessons.createdAt,
      courseId: courses.id,
      courseTitle: courses.title,
      moduleTitle: modules.title,
    })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .innerJoin(courses, eq(courses.id, lessons.courseId))
    .where(inArray(lessons.id, ids));
  if (opts.latest) return q.orderBy(desc(sql`coalesce(${lessons.publishAt}, ${lessons.createdAt})`), asc(lessons.title)).limit(opts.latest);
  const rows = await q;
  const order = new Map(ids.map((id, i) => [id, i]));
  return rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

/** On lesson view: upsert lesson_progress (in_progress if new, lastViewedAt always) and log `lesson_viewed`
 *  at most once per lesson per hour. Caller MUST have verified access with getAccessibleLesson. */
export async function recordLessonView(studentId: string, userId: string, lesson: { id: string; title: string }) {
  const now = new Date();
  await db
    .insert(lessonProgress)
    .values({ studentId, lessonId: lesson.id, status: "in_progress", firstViewedAt: now, lastViewedAt: now })
    .onConflictDoUpdate({ target: [lessonProgress.studentId, lessonProgress.lessonId], set: { lastViewedAt: now } });
  const [recent] = await db
    .select({ id: activityLogs.id })
    .from(activityLogs)
    .where(
      and(
        eq(activityLogs.studentId, studentId),
        eq(activityLogs.type, "lesson_viewed"),
        eq(activityLogs.entityId, lesson.id),
        gte(activityLogs.createdAt, new Date(now.getTime() - 3600_000)),
      ),
    )
    .limit(1);
  if (!recent) await logActivity(studentId, "lesson_viewed", { userId, entityType: "lesson", entityId: lesson.id, description: lesson.title });
}

/* ------------------------------------------------------------------ announcements & schedules */

/** Published, inside [startsAt, endsAt], scope all_students | program of an ACTIVE enrolment | class of the student. */
function announcementWhere(access: StudentAccess): SQL | undefined {
  const programIds = [...new Set(access.enrollments.map((e) => e.programId))];
  const scopes: (SQL | undefined)[] = [eq(announcements.scope, "all_students")];
  if (programIds.length) scopes.push(and(eq(announcements.scope, "program"), inArray(announcements.programId, programIds)));
  if (access.classIds.length) scopes.push(and(eq(announcements.scope, "class"), inArray(announcements.classId, access.classIds)));
  return and(
    eq(announcements.status, "published"),
    or(isNull(announcements.startsAt), lte(announcements.startsAt, sql`now()`)),
    or(isNull(announcements.endsAt), gte(announcements.endsAt, sql`now()`)),
    or(...scopes),
  );
}

export async function getStudentAnnouncements(access: StudentAccess, opts: { limit: number; offset?: number }) {
  const where = announcementWhere(access);
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: announcements.id,
        scope: announcements.scope,
        title: announcements.title,
        body: announcements.body,
        linkLabel: announcements.linkLabel,
        linkUrl: announcements.linkUrl,
        kind: announcements.kind,
        pinned: announcements.pinned,
        startsAt: announcements.startsAt,
        createdAt: announcements.createdAt,
        programName: programs.name,
        className: classes.name,
      })
      .from(announcements)
      .leftJoin(programs, eq(programs.id, announcements.programId))
      .leftJoin(classes, eq(classes.id, announcements.classId))
      .where(where)
      .orderBy(desc(announcements.pinned), desc(sql`coalesce(${announcements.startsAt}, ${announcements.createdAt})`))
      .limit(opts.limit)
      .offset(opts.offset ?? 0),
    db.select({ n: count() }).from(announcements).where(where),
  ]);
  return { rows, total: Number(total?.n ?? 0) };
}

/** Schedules of the student's classes. upcoming = not finished yet (end or start >= now). */
export async function getSchedules(classIds: string[], which: "upcoming" | "past", opts: { limit: number; offset?: number }) {
  if (!classIds.length) return { rows: [], total: 0 };
  const endExpr = sql`coalesce(${schedules.endsAt}, ${schedules.startsAt})`;
  const where = and(inArray(schedules.classId, classIds), which === "upcoming" ? sql`${endExpr} >= now()` : sql`${endExpr} < now()`);
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: schedules.id,
        title: schedules.title,
        startsAt: schedules.startsAt,
        endsAt: schedules.endsAt,
        location: schedules.location,
        note: schedules.note,
        status: schedules.status,
        className: classes.name,
        classLocation: classes.location,
      })
      .from(schedules)
      .innerJoin(classes, eq(classes.id, schedules.classId))
      .where(where)
      .orderBy(which === "upcoming" ? asc(schedules.startsAt) : desc(schedules.startsAt))
      .limit(opts.limit)
      .offset(opts.offset ?? 0),
    db.select({ n: count() }).from(schedules).where(where),
  ]);
  return { rows, total: Number(total?.n ?? 0) };
}

/* ------------------------------------------------------------------ assignments */

export type AssignmentState = "not_started" | "submitted" | "reviewed" | "revision_required" | "completed";
export type SubmissionRow = typeof assignmentSubmissions.$inferSelect;

/** Derived state of an assignment for the student (single source for list, detail and server action). */
export function assignmentState(
  a: { status: string; deadline: Date | null; allowLate: boolean },
  sub: Pick<SubmissionRow, "status" | "reviewedAt" | "submittedAt"> | null,
  now = new Date(),
) {
  const state: AssignmentState = sub ? sub.status : "not_started";
  const closed = a.status !== "published";
  const deadlinePassed = !!a.deadline && a.deadline.getTime() < now.getTime();
  const editable = state === "not_started" || state === "revision_required" || (state === "submitted" && !sub?.reviewedAt);
  const canSubmit = !closed && editable && (!deadlinePassed || a.allowLate);
  const late = !!sub && !!a.deadline && sub.submittedAt.getTime() > a.deadline.getTime();
  const overdue = state === "not_started" && deadlinePassed;
  const pending = state === "not_started" || state === "revision_required";
  return { state, closed, deadlinePassed, canSubmit, late, overdue, pending };
}

/** Assignments visible to the student (shared access rules) + own submission + derived state. */
export async function getStudentAssignments(access: StudentAccess) {
  const rows = await listAccessibleAssignments(access);
  const ids = rows.map((r) => r.assignment.id);
  const subs = ids.length
    ? await db
        .select()
        .from(assignmentSubmissions)
        .where(and(eq(assignmentSubmissions.studentId, access.studentId), inArray(assignmentSubmissions.assignmentId, ids)))
    : [];
  const byId = new Map(subs.map((s) => [s.assignmentId, s]));
  const now = new Date();
  return rows.map((r) => {
    const submission = byId.get(r.assignment.id) ?? null;
    return { ...r, submission, ...assignmentState(r.assignment, submission, now) };
  });
}

/* ------------------------------------------------------------------ assessments */

export type AssessmentWindow = "open" | "upcoming" | "ended" | "closed";

export function assessmentWindow(a: { status: string; availableFrom: Date | null; availableUntil: Date | null }, now = new Date()): AssessmentWindow {
  if (a.status !== "published") return "closed";
  if (a.availableFrom && a.availableFrom.getTime() > now.getTime()) return "upcoming";
  if (a.availableUntil && a.availableUntil.getTime() <= now.getTime()) return "ended";
  return "open";
}

export type AttemptSummary = {
  id: string;
  assessmentId: string;
  attemptNo: number;
  status: "in_progress" | "submitted" | "graded";
  score: number | null;
  maxScore: number | null;
  percent: number | null;
  passed: boolean | null;
  startedAt: Date;
  submittedAt: Date | null;
  deadlineAt: Date | null;
};

export async function getAttempts(studentId: string, assessmentIds: string[]): Promise<AttemptSummary[]> {
  if (!assessmentIds.length) return [];
  return db
    .select({
      id: assessmentAttempts.id,
      assessmentId: assessmentAttempts.assessmentId,
      attemptNo: assessmentAttempts.attemptNo,
      status: assessmentAttempts.status,
      score: assessmentAttempts.score,
      maxScore: assessmentAttempts.maxScore,
      percent: assessmentAttempts.percent,
      passed: assessmentAttempts.passed,
      startedAt: assessmentAttempts.startedAt,
      submittedAt: assessmentAttempts.submittedAt,
      deadlineAt: assessmentAttempts.deadlineAt,
    })
    .from(assessmentAttempts)
    .where(and(eq(assessmentAttempts.studentId, studentId), inArray(assessmentAttempts.assessmentId, assessmentIds)))
    .orderBy(desc(assessmentAttempts.attemptNo));
}

export async function getQuestionCounts(assessmentIds: string[]): Promise<Map<string, number>> {
  if (!assessmentIds.length) return new Map();
  const rows = await db
    .select({ assessmentId: assessmentQuestions.assessmentId, n: count() })
    .from(assessmentQuestions)
    .where(inArray(assessmentQuestions.assessmentId, assessmentIds))
    .groupBy(assessmentQuestions.assessmentId);
  return new Map(rows.map((r) => [r.assessmentId, Number(r.n)]));
}

/** Summary used by lists & detail: attempts, best graded attempt, start eligibility. */
export function summarizeAssessment(
  a: { status: string; availableFrom: Date | null; availableUntil: Date | null; maxAttempts: number | null },
  attempts: AttemptSummary[],
  questionCount: number,
  now = new Date(),
) {
  const graded = attempts.filter((x) => x.status === "graded");
  const best = graded.reduce<AttemptSummary | null>((b, x) => (!b || (x.percent ?? 0) > (b.percent ?? 0) ? x : b), null);
  const inProgress = attempts.find((x) => x.status === "in_progress") ?? null;
  const awaiting = attempts.some((x) => x.status === "submitted");
  const used = attempts.length;
  const remaining = a.maxAttempts ? Math.max(0, a.maxAttempts - used) : null;
  const window = assessmentWindow(a, now);
  const canStart = window === "open" && !inProgress && (remaining === null || remaining > 0) && questionCount > 0;
  return { best, inProgress, awaiting, used, remaining, window, canStart };
}

export async function getStudentAssessments(access: StudentAccess) {
  const rows = await listAccessibleAssessments(access);
  const ids = rows.map((r) => r.assessment.id);
  const [attempts, qCounts] = await Promise.all([getAttempts(access.studentId, ids), getQuestionCounts(ids)]);
  const now = new Date();
  return rows.map((r) => {
    const list = attempts.filter((x) => x.assessmentId === r.assessment.id);
    const questionCount = qCounts.get(r.assessment.id) ?? 0;
    return { ...r, attempts: list, questionCount, ...summarizeAssessment(r.assessment, list, questionCount, now) };
  });
}

/* ------------------------------------------------------------------ activity */

export async function getActivity(studentId: string, opts: { limit: number; offset?: number }) {
  const where = eq(activityLogs.studentId, studentId);
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: activityLogs.id,
        type: activityLogs.type,
        entityType: activityLogs.entityType,
        entityId: activityLogs.entityId,
        description: activityLogs.description,
        createdAt: activityLogs.createdAt,
      })
      .from(activityLogs)
      .where(where)
      .orderBy(desc(activityLogs.createdAt))
      .limit(opts.limit)
      .offset(opts.offset ?? 0),
    db.select({ n: count() }).from(activityLogs).where(where),
  ]);
  return { rows, total: Number(total?.n ?? 0) };
}
