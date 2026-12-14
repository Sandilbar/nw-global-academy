/**
 * NW Global English Academy — database schema (PostgreSQL, Drizzle ORM).
 * Single source of truth. Change via `npm run db:generate` (creates a SQL migration in /drizzle).
 *
 * Conventions:
 *  - uuid primary keys (defaultRandom), timestamptz everywhere.
 *  - enums are stored as text + documented unions (easier migrations than pg enums).
 *  - status columns drive publication/visibility; soft-delete via `archivedAt` / `deletedAt` where useful.
 */
import { relations } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  date,
  primaryKey,
  uniqueIndex,
  index,
  real,
  bigint,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => ts("created_at").notNull().defaultNow();
const updatedAt = () =>
  ts("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* =========================================================================
 * AUTHENTICATION & AUTHORIZATION
 * ========================================================================= */

/** kind: 'staff' (admin/tutor/editor) | 'student'. status: 'active' | 'inactive' */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").$type<"staff" | "student">().notNull(),
    /** lowercase email; optional for students (kids may not have one) */
    email: text("email"),
    /** lowercase login name; for students = student code (e.g. nwg-2026-0001) */
    username: text("username"),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    phone: text("phone"),
    avatarUrl: text("avatar_url"),
    status: text("status").$type<"active" | "inactive">().notNull().default("active"),
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    lastLoginAt: ts("last_login_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("users_email_uq").on(t.email),
    uniqueIndex("users_username_uq").on(t.username),
  ],
);

export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** super_admin | admin | tutor | content_editor | student (+ custom roles) */
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  isSystem: boolean("is_system").notNull().default(false),
  createdAt: createdAt(),
});

export const permissions = pgTable("permissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  group: text("group").notNull(),
  description: text("description").notNull(),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionId] })],
);

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.roleId] })],
);

/** Server-side sessions. The cookie holds a random secret; only its SHA-256 hash is stored. */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenHash: text("token_hash").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    lastSeenAt: ts("last_seen_at").notNull().defaultNow(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/* =========================================================================
 * ACADEMIC STRUCTURE
 * ========================================================================= */

export type FaqItem = { q: string; a: string };

/** status: 'draft' | 'published' | 'archived' */
export const programs = pgTable("programs", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: text("tagline"),
  /** short label shown as badge, e.g. "Anak-anak", "Remaja", "Persiapan Tes" */
  category: text("category"),
  shortDescription: text("short_description"),
  /** sanitized HTML */
  description: text("description"),
  targetAudience: text("target_audience"),
  imageUrl: text("image_url"),
  duration: text("duration"),
  meetings: text("meetings"),
  /** free text, e.g. "Rp750.000 / level" or "Hubungi kami" — never assumed current */
  priceLabel: text("price_label"),
  levelInfo: text("level_info"),
  facilities: jsonb("facilities").$type<string[]>().notNull().default([]),
  learningOutcomes: jsonb("learning_outcomes").$type<string[]>().notNull().default([]),
  /** sanitized HTML */
  curriculum: text("curriculum"),
  learningMethods: text("learning_methods"),
  assessmentInfo: text("assessment_info"),
  registrationInfo: text("registration_info"),
  faq: jsonb("faq").$type<FaqItem[]>().notNull().default([]),
  status: text("status").$type<"draft" | "published" | "archived">().notNull().default("draft"),
  featured: boolean("featured").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const levels = pgTable(
  "levels",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code"),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("levels_program_idx").on(t.programId)],
);

export type TutorEducation = { degree: string; institution: string; country?: string; year?: string };
export type TutorCertification = { name: string; score?: string; verified?: boolean };
export type SocialLink = { platform: string; url: string; label?: string };

/** Public tutor profile. Optionally linked to a staff user account (role tutor) via userId. */
export const tutors = pgTable("tutors", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .unique()
    .references(() => users.id, { onDelete: "set null" }),
  slug: text("slug").notNull().unique(),
  /** e.g. "Miss", "Mr." */
  honorific: text("honorific"),
  name: text("name").notNull(),
  /** short headline, e.g. "IELTS & Scholarship Mentor" */
  headline: text("headline"),
  photoUrl: text("photo_url"),
  /** sanitized HTML */
  bio: text("bio"),
  education: jsonb("education").$type<TutorEducation[]>().notNull().default([]),
  expertise: jsonb("expertise").$type<string[]>().notNull().default([]),
  certifications: jsonb("certifications").$type<TutorCertification[]>().notNull().default([]),
  /** awards / scholarships, e.g. "LPDP Scholarship Awardee" */
  achievements: jsonb("achievements").$type<string[]>().notNull().default([]),
  experience: text("experience"),
  socialLinks: jsonb("social_links").$type<SocialLink[]>().notNull().default([]),
  email: text("email"),
  status: text("status").$type<"active" | "inactive">().notNull().default("active"),
  showOnWebsite: boolean("show_on_website").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** status: 'planned' | 'active' | 'completed' | 'cancelled' */
export const classes = pgTable(
  "classes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "restrict" }),
    levelId: uuid("level_id").references(() => levels.id, { onDelete: "set null" }),
    batch: text("batch"),
    capacity: integer("capacity").notNull().default(5),
    startDate: date("start_date"),
    endDate: date("end_date"),
    /** human readable regular schedule, e.g. "Senin & Kamis, 16.00–17.30" */
    scheduleNote: text("schedule_note"),
    location: text("location"),
    status: text("status").$type<"planned" | "active" | "completed" | "cancelled">().notNull().default("planned"),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("classes_program_idx").on(t.programId), index("classes_level_idx").on(t.levelId)],
);

/** Many-to-many tutor <-> class. role: 'lead' | 'assistant' */
export const tutorAssignments = pgTable(
  "tutor_assignments",
  {
    tutorId: uuid("tutor_id")
      .notNull()
      .references(() => tutors.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    role: text("role").$type<"lead" | "assistant">().notNull().default("lead"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.tutorId, t.classId] })],
);

/** Class sessions/meetings. status: 'scheduled' | 'rescheduled' | 'cancelled' | 'done' */
export const schedules = pgTable(
  "schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    startsAt: ts("starts_at").notNull(),
    endsAt: ts("ends_at"),
    location: text("location"),
    note: text("note"),
    status: text("status").$type<"scheduled" | "rescheduled" | "cancelled" | "done">().notNull().default("scheduled"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("schedules_class_idx").on(t.classId, t.startsAt)],
);

/* =========================================================================
 * STUDENTS
 * ========================================================================= */

/** status: 'active' | 'inactive' | 'graduated' | 'archived'. userId is set once the account is activated. */
export const students = pgTable(
  "students",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .unique()
      .references(() => users.id, { onDelete: "set null" }),
    /** human-facing ID, e.g. NWG-2026-0001 (unique) */
    studentCode: text("student_code").notNull().unique(),
    fullName: text("full_name").notNull(),
    nickname: text("nickname"),
    email: text("email"),
    phone: text("phone"),
    birthDate: date("birth_date"),
    photoUrl: text("photo_url"),
    school: text("school"),
    notes: text("notes"),
    enrollmentDate: date("enrollment_date"),
    status: text("status").$type<"active" | "inactive" | "graduated" | "archived">().notNull().default("active"),
    /** students may edit their own phone number when true */
    allowPhoneEdit: boolean("allow_phone_edit").notNull().default(true),
    isDemo: boolean("is_demo").notNull().default(false),
    archivedAt: ts("archived_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("students_name_idx").on(t.fullName), index("students_status_idx").on(t.status)],
);

export const guardians = pgTable(
  "guardians",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    relationship: text("relationship"),
    phone: text("phone"),
    email: text("email"),
    isPrimary: boolean("is_primary").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("guardians_student_idx").on(t.studentId)],
);

/** A student's enrolment in a program/level (optionally in a specific class).
 *  status: 'active' | 'completed' | 'suspended' | 'cancelled'. Only 'active' grants learning access. */
export const studentEnrollments = pgTable(
  "student_enrollments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "restrict" }),
    levelId: uuid("level_id").references(() => levels.id, { onDelete: "set null" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    status: text("status").$type<"active" | "completed" | "suspended" | "cancelled">().notNull().default("active"),
    startDate: date("start_date"),
    endDate: date("end_date"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("enrollments_student_idx").on(t.studentId),
    index("enrollments_program_level_idx").on(t.programId, t.levelId),
    index("enrollments_class_idx").on(t.classId),
  ],
);

/** Class roster (kept in sync with enrollments.classId by the admin UI). */
export const classStudents = pgTable(
  "class_students",
  {
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    joinedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.classId, t.studentId] }), index("class_students_student_idx").on(t.studentId)],
);

/** One-time activation tokens. Raw token is NEVER stored — only HMAC-SHA256(pepper, normalized token).
 *  status: 'active' (unused, usable) | 'used' | 'revoked'. Expiry is evaluated from expiresAt. */
export const accessTokens = pgTable(
  "access_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenHash: text("token_hash").notNull().unique(),
    /** last 4 characters, for identification in admin lists (e.g. "…7KQ2") */
    tokenHint: text("token_hint").notNull(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    programId: uuid("program_id").references(() => programs.id, { onDelete: "set null" }),
    levelId: uuid("level_id").references(() => levels.id, { onDelete: "set null" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    batch: text("batch"),
    status: text("status").$type<"active" | "used" | "revoked">().notNull().default("active"),
    expiresAt: ts("expires_at"),
    usedAt: ts("used_at"),
    revokedAt: ts("revoked_at"),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    revokedById: uuid("revoked_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("tokens_student_idx").on(t.studentId), index("tokens_status_idx").on(t.status)],
);

/** event: 'created' | 'regenerated' | 'activated' | 'revoked' | 'expired' | 'activation_failed' */
export const tokenLogs = pgTable(
  "token_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenId: uuid("token_id").references(() => accessTokens.id, { onDelete: "set null" }),
    studentId: uuid("student_id").references(() => students.id, { onDelete: "set null" }),
    event: text("event").notNull(),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    ip: text("ip"),
    detail: text("detail"),
    createdAt: createdAt(),
  },
  (t) => [index("token_logs_created_idx").on(t.createdAt)],
);

/* =========================================================================
 * LEARNING MANAGEMENT
 * Program → Level → Course → Module → Lesson → Learning resources
 * ========================================================================= */

/** Access rule: a student can open a course when they have an ACTIVE enrollment with the same programId
 *  and (course.levelId IS NULL or course.levelId = enrollment.levelId). status: 'draft'|'published'|'archived' */
export const courses = pgTable(
  "courses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "restrict" }),
    levelId: uuid("level_id").references(() => levels.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description"),
    coverUrl: text("cover_url"),
    status: text("status").$type<"draft" | "published" | "archived">().notNull().default("draft"),
    sortOrder: integer("sort_order").notNull().default(0),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("courses_program_level_idx").on(t.programId, t.levelId)],
);

export const modules = pgTable(
  "modules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    status: text("status").$type<"draft" | "published" | "archived">().notNull().default("published"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("modules_course_idx").on(t.courseId, t.sortOrder)],
);

/** status: 'draft' | 'published' | 'scheduled' (visible once publishAt <= now) | 'archived'
 *  accessMode: 'course' (everyone with course access) | 'classes' (only classes listed in lesson_class_access) */
export const lessons = pgTable(
  "lessons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => modules.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    objectives: jsonb("objectives").$type<string[]>().notNull().default([]),
    /** sanitized HTML (rich text lesson body) */
    content: text("content"),
    durationMinutes: integer("duration_minutes"),
    sortOrder: integer("sort_order").notNull().default(0),
    status: text("status").$type<"draft" | "published" | "scheduled" | "archived">().notNull().default("draft"),
    publishAt: ts("publish_at"),
    accessMode: text("access_mode").$type<"course" | "classes">().notNull().default("course"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("lessons_module_idx").on(t.moduleId, t.sortOrder), index("lessons_course_idx").on(t.courseId)],
);

export const lessonClassAccess = pgTable(
  "lesson_class_access",
  {
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.lessonId, t.classId] })],
);

/** type: 'pdf'|'document'|'presentation'|'image'|'video'|'audio'|'worksheet'|'link'|'embed'
 *  - file based types use assetId (private media asset, streamed via /api/files/[id])
 *  - 'video' may use assetId OR url (YouTube/Vimeo/Drive embed); 'link' uses url; 'embed' uses url (whitelisted hosts)
 *  allowDownload=false → served inline only (Content-Disposition: inline), download button hidden AND refused server-side. */
export const learningResources = pgTable(
  "learning_resources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    type: text("type")
      .$type<"pdf" | "document" | "presentation" | "image" | "video" | "audio" | "worksheet" | "link" | "embed">()
      .notNull(),
    title: text("title").notNull(),
    description: text("description"),
    assetId: uuid("asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    url: text("url"),
    allowDownload: boolean("allow_download").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("resources_lesson_idx").on(t.lessonId, t.sortOrder), index("resources_asset_idx").on(t.assetId)],
);

/** status: 'in_progress' | 'completed' */
export const lessonProgress = pgTable(
  "lesson_progress",
  {
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    status: text("status").$type<"in_progress" | "completed">().notNull().default("in_progress"),
    completedAt: ts("completed_at"),
    firstViewedAt: ts("first_viewed_at").notNull().defaultNow(),
    lastViewedAt: ts("last_viewed_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.studentId, t.lessonId] })],
);

/** submissionTypes ⊆ ['file','image','text','link']. status: 'draft' | 'published' | 'closed'
 *  classId (optional) restricts the assignment to one class; otherwise all students with course access. */
export const assignments = pgTable(
  "assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    moduleId: uuid("module_id").references(() => modules.id, { onDelete: "set null" }),
    lessonId: uuid("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    /** sanitized HTML */
    instructions: text("instructions"),
    deadline: ts("deadline"),
    attachmentAssetId: uuid("attachment_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    submissionTypes: jsonb("submission_types").$type<("file" | "image" | "text" | "link")[]>().notNull().default(["text"]),
    maxScore: integer("max_score").notNull().default(100),
    allowLate: boolean("allow_late").notNull().default(true),
    status: text("status").$type<"draft" | "published" | "closed">().notNull().default("draft"),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("assignments_course_idx").on(t.courseId)],
);

/** One row per (assignment, student); resubmission updates the row and increments attempt.
 *  status: 'submitted' | 'reviewed' | 'revision_required' | 'completed'  ("Not Started" = no row). */
export const assignmentSubmissions = pgTable(
  "assignment_submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    status: text("status").$type<"submitted" | "reviewed" | "revision_required" | "completed">().notNull().default("submitted"),
    textAnswer: text("text_answer"),
    linkUrl: text("link_url"),
    fileAssetId: uuid("file_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    attempt: integer("attempt").notNull().default(1),
    submittedAt: ts("submitted_at").notNull().defaultNow(),
    score: real("score"),
    feedback: text("feedback"),
    reviewedById: uuid("reviewed_by_id").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: ts("reviewed_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("submissions_assignment_student_uq").on(t.assignmentId, t.studentId)],
);

/** status: 'draft' | 'published' | 'closed' */
export const assessments = pgTable(
  "assessments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    moduleId: uuid("module_id").references(() => modules.id, { onDelete: "set null" }),
    lessonId: uuid("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description"),
    timeLimitMinutes: integer("time_limit_minutes"),
    randomizeQuestions: boolean("randomize_questions").notNull().default(false),
    /** percent 0..100 */
    passingScore: integer("passing_score").notNull().default(70),
    maxAttempts: integer("max_attempts"),
    showCorrectAnswers: boolean("show_correct_answers").notNull().default(false),
    availableFrom: ts("available_from"),
    availableUntil: ts("available_until"),
    status: text("status").$type<"draft" | "published" | "closed">().notNull().default("draft"),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("assessments_course_idx").on(t.courseId)],
);

/** type: 'multiple_choice' | 'true_false' | 'fill_blank' | 'short_answer'
 *  - multiple_choice / true_false → options with isCorrect (auto graded)
 *  - fill_blank → acceptedAnswers (case/space-insensitive match, auto graded)
 *  - short_answer → manual grading */
export const assessmentQuestions = pgTable(
  "assessment_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    type: text("type").$type<"multiple_choice" | "true_false" | "fill_blank" | "short_answer">().notNull(),
    prompt: text("prompt").notNull(),
    points: real("points").notNull().default(1),
    acceptedAnswers: jsonb("accepted_answers").$type<string[]>().notNull().default([]),
    explanation: text("explanation"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("questions_assessment_idx").on(t.assessmentId, t.sortOrder)],
);

export const assessmentOptions = pgTable(
  "assessment_options",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => assessmentQuestions.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    isCorrect: boolean("is_correct").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("options_question_idx").on(t.questionId)],
);

/** status: 'in_progress' | 'submitted' (awaiting manual grading) | 'graded' */
export const assessmentAttempts = pgTable(
  "assessment_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    attemptNo: integer("attempt_no").notNull().default(1),
    status: text("status").$type<"in_progress" | "submitted" | "graded">().notNull().default("in_progress"),
    /** question id order shown to the student (for randomized quizzes) */
    questionOrder: jsonb("question_order").$type<string[]>().notNull().default([]),
    startedAt: ts("started_at").notNull().defaultNow(),
    /** startedAt + time limit; server rejects/auto-submits answers after this */
    deadlineAt: ts("deadline_at"),
    submittedAt: ts("submitted_at"),
    score: real("score"),
    maxScore: real("max_score"),
    percent: real("percent"),
    passed: boolean("passed"),
    feedback: text("feedback"),
    gradedById: uuid("graded_by_id").references(() => users.id, { onDelete: "set null" }),
    gradedAt: ts("graded_at"),
  },
  (t) => [index("attempts_assessment_student_idx").on(t.assessmentId, t.studentId)],
);

export const assessmentAnswers = pgTable(
  "assessment_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => assessmentAttempts.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => assessmentQuestions.id, { onDelete: "cascade" }),
    optionId: uuid("option_id").references(() => assessmentOptions.id, { onDelete: "set null" }),
    textAnswer: text("text_answer"),
    isCorrect: boolean("is_correct"),
    pointsAwarded: real("points_awarded"),
    feedback: text("feedback"),
  },
  (t) => [uniqueIndex("answers_attempt_question_uq").on(t.attemptId, t.questionId)],
);

/** Gradebook entries. sourceType: 'assignment' | 'assessment' | 'manual'. Upserted when work is graded. */
export const grades = pgTable(
  "grades",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").references(() => courses.id, { onDelete: "set null" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    sourceType: text("source_type").$type<"assignment" | "assessment" | "manual">().notNull(),
    sourceId: uuid("source_id"),
    title: text("title").notNull(),
    score: real("score").notNull(),
    maxScore: real("max_score").notNull().default(100),
    feedback: text("feedback"),
    gradedById: uuid("graded_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("grades_student_idx").on(t.studentId),
    uniqueIndex("grades_source_uq").on(t.studentId, t.sourceType, t.sourceId),
  ],
);

/* =========================================================================
 * WEBSITE CMS
 * ========================================================================= */

/** Files (uploads). visibility 'public' → served at /media/{id} to anyone;
 *  'private' → served only via /api/files/{id} after authorization. Stored by key in the storage driver. */
export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storageKey: text("storage_key").notNull().unique(),
    originalName: text("original_name").notNull(),
    displayName: text("display_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    /** 'image' | 'document' | 'pdf' | 'video' | 'audio' | 'worksheet' | 'other' */
    category: text("category").notNull(),
    visibility: text("visibility").$type<"public" | "private">().notNull().default("private"),
    /** 'library' (uploaded by staff) | 'submission' (uploaded by a student) | 'avatar' */
    purpose: text("purpose").notNull().default("library"),
    altText: text("alt_text"),
    uploadedById: uuid("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("media_category_idx").on(t.category), index("media_created_idx").on(t.createdAt)],
);

/** Fixed pages managed by the CMS: key 'home' | 'about' | 'contact' | 'programs' | 'resources' | 'news' */
export const pages = pgTable("pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  title: text("title").notNull(),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  ogImageUrl: text("og_image_url"),
  updatedAt: updatedAt(),
});

/** Simple modular page builder: sections can be enabled/disabled, reordered and edited.
 *  `type` decides how the public site renders it; `data` holds type-specific fields (see docs/ARCHITECTURE.md). */
export const pageSections = pgTable(
  "page_sections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    /** stable identifier within the page, e.g. 'hero', 'highlights' */
    key: text("key").notNull(),
    type: text("type").notNull(),
    eyebrow: text("eyebrow"),
    title: text("title"),
    subtitle: text("subtitle"),
    /** sanitized HTML */
    body: text("body"),
    imageUrl: text("image_url"),
    data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
    enabled: boolean("enabled").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("page_sections_page_key_uq").on(t.pageId, t.key)],
);

/** type: 'resource' | 'news' */
export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type").$type<"resource" | "news">().notNull(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [uniqueIndex("categories_type_slug_uq").on(t.type, t.slug)],
);

export const tags = pgTable("tags", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
});

/** Public learning resources (type 'resource') and news/activities (type 'news').
 *  status: 'draft' | 'published' | 'scheduled' (public once publishedAt <= now) | 'archived' */
export const articles = pgTable(
  "articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type").$type<"resource" | "news">().notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    excerpt: text("excerpt"),
    /** sanitized HTML */
    content: text("content"),
    thumbnailUrl: text("thumbnail_url"),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    authorName: text("author_name"),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    status: text("status").$type<"draft" | "published" | "scheduled" | "archived">().notNull().default("draft"),
    publishedAt: ts("published_at"),
    featured: boolean("featured").notNull().default(false),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("articles_type_slug_uq").on(t.type, t.slug),
    index("articles_public_idx").on(t.type, t.status, t.publishedAt),
  ],
);

export const articleTags = pgTable(
  "article_tags",
  {
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.articleId, t.tagId] })],
);

/** scope:
 *  - 'site_bar'     → public announcement bar at the top of the website
 *  - 'all_students' → every logged-in student
 *  - 'program'      → students with an active enrollment in programId
 *  - 'class'        → students in classId
 *  status: 'draft' | 'published' | 'archived'; visible when published and now within [startsAt, endsAt] */
export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scope: text("scope").$type<"site_bar" | "all_students" | "program" | "class">().notNull(),
    programId: uuid("program_id").references(() => programs.id, { onDelete: "cascade" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** sanitized HTML (plain short text for site_bar) */
    body: text("body"),
    linkLabel: text("link_label"),
    linkUrl: text("link_url"),
    /** 'info' | 'schedule_change' | 'event' | 'urgent' */
    kind: text("kind").notNull().default("info"),
    pinned: boolean("pinned").notNull().default(false),
    status: text("status").$type<"draft" | "published" | "archived">().notNull().default("draft"),
    startsAt: ts("starts_at"),
    endsAt: ts("ends_at"),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("announcements_scope_idx").on(t.scope, t.status)],
);

export const faqs = pgTable("faqs", {
  id: uuid("id").primaryKey().defaultRandom(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  /** 'program' | 'biaya' | 'jadwal' | 'level' | 'materi' | 'sertifikat' | 'pendaftaran' | 'portal' | 'umum' */
  category: text("category").notNull().default("umum"),
  sortOrder: integer("sort_order").notNull().default(0),
  status: text("status").$type<"draft" | "published">().notNull().default("published"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Only shown publicly when status = 'published' AND consentConfirmed = true. */
export const testimonials = pgTable("testimonials", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  role: text("role"),
  quote: text("quote").notNull(),
  photoUrl: text("photo_url"),
  rating: integer("rating"),
  programId: uuid("program_id").references(() => programs.id, { onDelete: "set null" }),
  consentConfirmed: boolean("consent_confirmed").notNull().default(false),
  status: text("status").$type<"draft" | "published">().notNull().default("draft"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  startsAt: ts("starts_at").notNull(),
  endsAt: ts("ends_at"),
  location: text("location"),
  imageUrl: text("image_url"),
  registrationUrl: text("registration_url"),
  status: text("status").$type<"draft" | "published" | "archived">().notNull().default("draft"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const galleryItems = pgTable("gallery_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  caption: text("caption"),
  imageUrl: text("image_url").notNull(),
  album: text("album"),
  takenAt: date("taken_at"),
  sortOrder: integer("sort_order").notNull().default(0),
  status: text("status").$type<"draft" | "published">().notNull().default("published"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Key/value site settings (see src/lib/settings.ts for keys & defaults). */
export const websiteSettings = pgTable("website_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedAt: updatedAt(),
});

/** location: 'header' | 'footer_explore' | 'footer_programs' | 'footer_legal' */
export const navigationItems = pgTable(
  "navigation_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    location: text("location").notNull(),
    label: text("label").notNull(),
    href: text("href").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    enabled: boolean("enabled").notNull().default(true),
    openInNewTab: boolean("open_in_new_tab").notNull().default(false),
  },
  (t) => [index("nav_location_idx").on(t.location, t.sortOrder)],
);

/** Messages from the public contact form. status: 'new' | 'in_progress' | 'closed' */
export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  programInterest: text("program_interest"),
  message: text("message").notNull(),
  status: text("status").$type<"new" | "in_progress" | "closed">().notNull().default("new"),
  ip: text("ip"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* =========================================================================
 * SYSTEM
 * ========================================================================= */

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body"),
    link: text("link"),
    readAt: ts("read_at"),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

/** Security/administrative audit trail (append-only). */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    actorName: text("actor_name"),
    /** e.g. 'auth.login', 'auth.logout', 'token.create', 'student.update', 'content.publish', 'grade.update' */
    action: text("action").notNull(),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    summary: text("summary"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ip: text("ip"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt), index("audit_action_idx").on(t.action)],
);

/** Learning activity stream for students.
 *  type: 'login' | 'lesson_viewed' | 'lesson_completed' | 'assignment_submitted' | 'assessment_submitted' | 'profile_updated' */
export const activityLogs = pgTable(
  "activity_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id").references(() => students.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    description: text("description"),
    createdAt: createdAt(),
  },
  (t) => [index("activity_student_idx").on(t.studentId, t.createdAt)],
);

/** Fixed-window rate limiter storage (works across serverless instances). */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: ts("reset_at").notNull(),
});

/* =========================================================================
 * RELATIONS (for db.query.* relational API)
 * ========================================================================= */

export const usersRelations = relations(users, ({ many, one }) => ({
  roles: many(userRoles),
  sessions: many(sessions),
  student: one(students, { fields: [users.id], references: [students.userId] }),
  tutor: one(tutors, { fields: [users.id], references: [tutors.userId] }),
}));
export const rolesRelations = relations(roles, ({ many }) => ({
  permissions: many(rolePermissions),
  users: many(userRoles),
}));
export const rolePermissionsRelations = relations(rolePermissions, ({ one }) => ({
  role: one(roles, { fields: [rolePermissions.roleId], references: [roles.id] }),
  permission: one(permissions, { fields: [rolePermissions.permissionId], references: [permissions.id] }),
}));
export const userRolesRelations = relations(userRoles, ({ one }) => ({
  user: one(users, { fields: [userRoles.userId], references: [users.id] }),
  role: one(roles, { fields: [userRoles.roleId], references: [roles.id] }),
}));
export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));
export const programsRelations = relations(programs, ({ many }) => ({
  levels: many(levels),
  classes: many(classes),
  courses: many(courses),
}));
export const levelsRelations = relations(levels, ({ one, many }) => ({
  program: one(programs, { fields: [levels.programId], references: [programs.id] }),
  classes: many(classes),
  courses: many(courses),
}));
export const tutorsRelations = relations(tutors, ({ one, many }) => ({
  user: one(users, { fields: [tutors.userId], references: [users.id] }),
  assignments: many(tutorAssignments),
}));
export const classesRelations = relations(classes, ({ one, many }) => ({
  program: one(programs, { fields: [classes.programId], references: [programs.id] }),
  level: one(levels, { fields: [classes.levelId], references: [levels.id] }),
  tutors: many(tutorAssignments),
  students: many(classStudents),
  schedules: many(schedules),
}));
export const tutorAssignmentsRelations = relations(tutorAssignments, ({ one }) => ({
  tutor: one(tutors, { fields: [tutorAssignments.tutorId], references: [tutors.id] }),
  class: one(classes, { fields: [tutorAssignments.classId], references: [classes.id] }),
}));
export const schedulesRelations = relations(schedules, ({ one }) => ({
  class: one(classes, { fields: [schedules.classId], references: [classes.id] }),
}));
export const studentsRelations = relations(students, ({ one, many }) => ({
  user: one(users, { fields: [students.userId], references: [users.id] }),
  guardians: many(guardians),
  enrollments: many(studentEnrollments),
  classes: many(classStudents),
  tokens: many(accessTokens),
}));
export const guardiansRelations = relations(guardians, ({ one }) => ({
  student: one(students, { fields: [guardians.studentId], references: [students.id] }),
}));
export const studentEnrollmentsRelations = relations(studentEnrollments, ({ one }) => ({
  student: one(students, { fields: [studentEnrollments.studentId], references: [students.id] }),
  program: one(programs, { fields: [studentEnrollments.programId], references: [programs.id] }),
  level: one(levels, { fields: [studentEnrollments.levelId], references: [levels.id] }),
  class: one(classes, { fields: [studentEnrollments.classId], references: [classes.id] }),
}));
export const classStudentsRelations = relations(classStudents, ({ one }) => ({
  class: one(classes, { fields: [classStudents.classId], references: [classes.id] }),
  student: one(students, { fields: [classStudents.studentId], references: [students.id] }),
}));
export const accessTokensRelations = relations(accessTokens, ({ one }) => ({
  student: one(students, { fields: [accessTokens.studentId], references: [students.id] }),
  program: one(programs, { fields: [accessTokens.programId], references: [programs.id] }),
  level: one(levels, { fields: [accessTokens.levelId], references: [levels.id] }),
  class: one(classes, { fields: [accessTokens.classId], references: [classes.id] }),
}));
export const coursesRelations = relations(courses, ({ one, many }) => ({
  program: one(programs, { fields: [courses.programId], references: [programs.id] }),
  level: one(levels, { fields: [courses.levelId], references: [levels.id] }),
  modules: many(modules),
  lessons: many(lessons),
  assignments: many(assignments),
  assessments: many(assessments),
}));
export const modulesRelations = relations(modules, ({ one, many }) => ({
  course: one(courses, { fields: [modules.courseId], references: [courses.id] }),
  lessons: many(lessons),
}));
export const lessonsRelations = relations(lessons, ({ one, many }) => ({
  module: one(modules, { fields: [lessons.moduleId], references: [modules.id] }),
  course: one(courses, { fields: [lessons.courseId], references: [courses.id] }),
  resources: many(learningResources),
  classAccess: many(lessonClassAccess),
}));
export const lessonClassAccessRelations = relations(lessonClassAccess, ({ one }) => ({
  lesson: one(lessons, { fields: [lessonClassAccess.lessonId], references: [lessons.id] }),
  class: one(classes, { fields: [lessonClassAccess.classId], references: [classes.id] }),
}));
export const learningResourcesRelations = relations(learningResources, ({ one }) => ({
  lesson: one(lessons, { fields: [learningResources.lessonId], references: [lessons.id] }),
  asset: one(mediaAssets, { fields: [learningResources.assetId], references: [mediaAssets.id] }),
}));
export const assignmentsRelations = relations(assignments, ({ one, many }) => ({
  course: one(courses, { fields: [assignments.courseId], references: [courses.id] }),
  module: one(modules, { fields: [assignments.moduleId], references: [modules.id] }),
  lesson: one(lessons, { fields: [assignments.lessonId], references: [lessons.id] }),
  class: one(classes, { fields: [assignments.classId], references: [classes.id] }),
  attachment: one(mediaAssets, { fields: [assignments.attachmentAssetId], references: [mediaAssets.id] }),
  submissions: many(assignmentSubmissions),
}));
export const assignmentSubmissionsRelations = relations(assignmentSubmissions, ({ one }) => ({
  assignment: one(assignments, { fields: [assignmentSubmissions.assignmentId], references: [assignments.id] }),
  student: one(students, { fields: [assignmentSubmissions.studentId], references: [students.id] }),
  file: one(mediaAssets, { fields: [assignmentSubmissions.fileAssetId], references: [mediaAssets.id] }),
}));
export const assessmentsRelations = relations(assessments, ({ one, many }) => ({
  course: one(courses, { fields: [assessments.courseId], references: [courses.id] }),
  questions: many(assessmentQuestions),
  attempts: many(assessmentAttempts),
}));
export const assessmentQuestionsRelations = relations(assessmentQuestions, ({ one, many }) => ({
  assessment: one(assessments, { fields: [assessmentQuestions.assessmentId], references: [assessments.id] }),
  options: many(assessmentOptions),
}));
export const assessmentOptionsRelations = relations(assessmentOptions, ({ one }) => ({
  question: one(assessmentQuestions, { fields: [assessmentOptions.questionId], references: [assessmentQuestions.id] }),
}));
export const assessmentAttemptsRelations = relations(assessmentAttempts, ({ one, many }) => ({
  assessment: one(assessments, { fields: [assessmentAttempts.assessmentId], references: [assessments.id] }),
  student: one(students, { fields: [assessmentAttempts.studentId], references: [students.id] }),
  answers: many(assessmentAnswers),
}));
export const assessmentAnswersRelations = relations(assessmentAnswers, ({ one }) => ({
  attempt: one(assessmentAttempts, { fields: [assessmentAnswers.attemptId], references: [assessmentAttempts.id] }),
  question: one(assessmentQuestions, { fields: [assessmentAnswers.questionId], references: [assessmentQuestions.id] }),
  option: one(assessmentOptions, { fields: [assessmentAnswers.optionId], references: [assessmentOptions.id] }),
}));
export const gradesRelations = relations(grades, ({ one }) => ({
  student: one(students, { fields: [grades.studentId], references: [students.id] }),
  course: one(courses, { fields: [grades.courseId], references: [courses.id] }),
}));
export const pagesRelations = relations(pages, ({ many }) => ({
  sections: many(pageSections),
}));
export const pageSectionsRelations = relations(pageSections, ({ one }) => ({
  page: one(pages, { fields: [pageSections.pageId], references: [pages.id] }),
}));
export const categoriesRelations = relations(categories, ({ many }) => ({
  articles: many(articles),
}));
export const articlesRelations = relations(articles, ({ one, many }) => ({
  category: one(categories, { fields: [articles.categoryId], references: [categories.id] }),
  tags: many(articleTags),
}));
export const articleTagsRelations = relations(articleTags, ({ one }) => ({
  article: one(articles, { fields: [articleTags.articleId], references: [articles.id] }),
  tag: one(tags, { fields: [articleTags.tagId], references: [tags.id] }),
}));
export const announcementsRelations = relations(announcements, ({ one }) => ({
  program: one(programs, { fields: [announcements.programId], references: [programs.id] }),
  class: one(classes, { fields: [announcements.classId], references: [classes.id] }),
}));
export const testimonialsRelations = relations(testimonials, ({ one }) => ({
  program: one(programs, { fields: [testimonials.programId], references: [programs.id] }),
}));

