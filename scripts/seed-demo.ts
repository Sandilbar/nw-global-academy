/**
 * DEMO data for local testing / walkthroughs — clearly separated from production data:
 *  - every row is flagged `is_demo = true` (students, classes, courses) or prefixed "[DEMO]"
 *  - refuses to run against a non-local database unless ALLOW_DEMO_SEED=1
 *  - `npm run db:demo:clean` removes all of it again
 * The demo activation token is printed ONCE to the console (stored hashed) and expires in 7 days.
 */
import { createHmac, randomBytes } from "node:crypto";
import { and, eq, inArray, like } from "drizzle-orm";
import { connect, schema as s } from "./lib/db";

const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || process.env.NETLIFY_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url) && process.env.ALLOW_DEMO_SEED !== "1") {
  console.error("Refusing to seed demo data into a non-local database. Set ALLOW_DEMO_SEED=1 to override.");
  process.exit(1);
}
const { sql, db } = connect();
const clean = process.argv.includes("--clean");

async function cleanDemo() {
  const st = await db.select({ id: s.students.id, userId: s.students.userId }).from(s.students).where(eq(s.students.isDemo, true));
  const userIds = st.map((x) => x.userId).filter(Boolean) as string[];
  if (st.length) await db.delete(s.students).where(inArray(s.students.id, st.map((x) => x.id)));
  if (userIds.length) await db.delete(s.users).where(inArray(s.users.id, userIds));
  await db.delete(s.courses).where(eq(s.courses.isDemo, true));
  await db.delete(s.classes).where(eq(s.classes.isDemo, true));
  await db.delete(s.announcements).where(like(s.announcements.title, "[DEMO]%"));
  console.log(`Demo data removed (${st.length} students).`);
}

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function demoToken() {
  const b = randomBytes(16);
  let body = "";
  for (let i = 0; i < 16; i++) body += ALPHABET[b[i] & 31];
  const pepper = process.env.TOKEN_PEPPER && process.env.TOKEN_PEPPER.length >= 32 ? process.env.TOKEN_PEPPER : "dev-insecure-TOKEN_PEPPER-change-me-0000000000000000";
  return { token: `NWG-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12)}`, hash: createHmac("sha256", pepper).update(body).digest("hex"), hint: body.slice(12) };
}

async function seed() {
  await cleanDemo();
  const [prog] = await db.select().from(s.programs).where(eq(s.programs.slug, "elementary")).limit(1);
  if (!prog) throw new Error("Run `npm run db:seed` first.");
  const [lvl] = await db.select().from(s.levels).where(eq(s.levels.programId, prog.id)).limit(1);
  const [tutor] = await db.select().from(s.tutors).limit(1);
  const now = Date.now();
  const day = 864e5;

  const [cls] = await db.insert(s.classes).values({ name: "[DEMO] Junior A", programId: prog.id, levelId: lvl?.id, batch: "DEMO", capacity: 5, status: "active", scheduleNote: "Senin & Rabu 16.00–17.30 WITA (contoh)", isDemo: true }).returning();
  if (tutor) await db.insert(s.tutorAssignments).values({ classId: cls.id, tutorId: tutor.id, role: "lead" });
  await db.insert(s.schedules).values([
    { classId: cls.id, title: "Unit 1 — Greetings", startsAt: new Date(now + 1 * day), endsAt: new Date(now + 1 * day + 90 * 60e3), location: "Ruang kelas" },
    { classId: cls.id, title: "Unit 2 — My Family", startsAt: new Date(now + 3 * day), endsAt: new Date(now + 3 * day + 90 * 60e3), location: "Ruang kelas" },
  ]);

  const [course] = await db.insert(s.courses).values({ programId: prog.id, levelId: lvl?.id ?? null, title: "[DEMO] Junior English Level 1", slug: `demo-junior-english-${randomBytes(3).toString("hex")}`, description: "Kursus contoh untuk demo portal siswa.", status: "published", isDemo: true }).returning();
  const [mod] = await db.insert(s.modules).values({ courseId: course.id, title: "Unit 1 — Greetings & Introductions", status: "published" }).returning();
  const [l1, l2] = await db
    .insert(s.lessons)
    .values([
      { moduleId: mod.id, courseId: course.id, title: "Saying Hello", description: "Salam dan perkenalan diri.", objectives: ["Menyapa dengan sopan", "Memperkenalkan diri"], content: "<h2>Greetings</h2><p><strong>Hello!</strong> Good morning! How are you?</p><ul><li>I'm fine, thank you.</li><li>Nice to meet you.</li></ul>", durationMinutes: 20, status: "published", sortOrder: 0 },
      { moduleId: mod.id, courseId: course.id, title: "Introducing Yourself", description: "My name is…", objectives: ["Menyebut nama, umur, dan asal"], content: "<p>My name is Rina. I am ten years old. I live in Mangkutana.</p>", durationMinutes: 25, status: "published", sortOrder: 1 },
    ])
    .returning();
  await db.insert(s.learningResources).values({ lessonId: l1.id, type: "link", title: "Contoh tautan latihan", url: "https://learnenglishkids.britishcouncil.org/", sortOrder: 0 });
  await db.insert(s.assignments).values({ courseId: course.id, lessonId: l2.id, classId: cls.id, title: "[DEMO] Write about yourself", instructions: "<p>Tulis 5 kalimat tentang dirimu dalam bahasa Inggris.</p>", deadline: new Date(now + 5 * day), submissionTypes: ["text", "file"], maxScore: 100, status: "published" });
  const [quiz] = await db.insert(s.assessments).values({ courseId: course.id, classId: cls.id, title: "[DEMO] Quiz Unit 1", description: "3 soal singkat.", timeLimitMinutes: 10, passingScore: 70, maxAttempts: 3, showCorrectAnswers: true, status: "published" }).returning();
  const [q1, q2] = await db
    .insert(s.assessmentQuestions)
    .values([
      { assessmentId: quiz.id, type: "multiple_choice", prompt: "How do you answer “How are you?”", points: 1, sortOrder: 0 },
      { assessmentId: quiz.id, type: "true_false", prompt: "“Good night” is used when we meet someone in the morning.", points: 1, sortOrder: 1 },
      { assessmentId: quiz.id, type: "fill_blank", prompt: "Nice to ___ you.", points: 1, acceptedAnswers: ["meet"], sortOrder: 2 },
    ])
    .returning();
  await db.insert(s.assessmentOptions).values([
    { questionId: q1.id, text: "I'm fine, thank you.", isCorrect: true, sortOrder: 0 },
    { questionId: q1.id, text: "I'm ten years old.", isCorrect: false, sortOrder: 1 },
    { questionId: q1.id, text: "My name is Rina.", isCorrect: false, sortOrder: 2 },
    { questionId: q2.id, text: "True", isCorrect: false, sortOrder: 0 },
    { questionId: q2.id, text: "False", isCorrect: true, sortOrder: 1 },
  ]);

  const [st] = await db.insert(s.students).values({ studentCode: `DEMO-${randomBytes(2).toString("hex").toUpperCase()}`, fullName: "Siswa Demo", nickname: "Demo", isDemo: true, notes: "Data demo — hapus dengan npm run db:demo:clean" }).returning();
  await db.insert(s.studentEnrollments).values({ studentId: st.id, programId: prog.id, levelId: lvl?.id ?? null, classId: cls.id });
  await db.insert(s.classStudents).values({ classId: cls.id, studentId: st.id });
  await db.insert(s.announcements).values({ scope: "all_students", title: "[DEMO] Selamat datang di Student Portal", body: "<p>Ini pengumuman contoh.</p>", status: "published" });
  const t = demoToken();
  await db.insert(s.accessTokens).values({ tokenHash: t.hash, tokenHint: t.hint, studentId: st.id, programId: prog.id, levelId: lvl?.id ?? null, classId: cls.id, batch: "DEMO", expiresAt: new Date(now + 7 * day) });

  console.log("Demo data created (flagged is_demo / [DEMO]).");
  console.log(`  Student: ${st.fullName} (${st.studentCode})`);
  console.log(`  Activation token (shown once, expires in 7 days): ${t.token}`);
  console.log("  Activate at /student/activate. Remove everything with: npm run db:demo:clean");
}

(clean ? cleanDemo() : seed())
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
void and;
