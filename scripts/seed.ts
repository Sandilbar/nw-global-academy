/**
 * Production-safe initial data (idempotent — safe to run repeatedly; never overwrites edited content):
 *   roles & permissions, website settings, navigation, CMS pages/sections, programs & levels,
 *   tutors, article categories, FAQ, starter learning-resource articles.
 * Source: the existing NW Global English landing page (nwglobalenglish.netlify.app).
 * NOT seeded on purpose: students, tokens, schedules, grades, testimonials, news, prices
 * (prices on the old page may be outdated → "Hubungi kami"; see docs/CONTENT-NOTES.md).
 */
import { eq } from "drizzle-orm";
import { connect, schema as s } from "./lib/db";
import { ALL_PERMISSIONS, PERMISSIONS, SYSTEM_ROLES } from "../src/lib/auth/permissions";
import { SETTINGS_DEFAULTS } from "../src/lib/settings-defaults";

const { sql, db } = connect();

async function seedRbac() {
  for (const key of ALL_PERMISSIONS) {
    const p = PERMISSIONS[key];
    await db.insert(s.permissions).values({ key, group: p.group, description: p.description }).onConflictDoUpdate({ target: s.permissions.key, set: { group: p.group, description: p.description } });
  }
  const perms = await db.select().from(s.permissions);
  const permId = new Map(perms.map((p) => [p.key, p.id]));
  for (const [key, r] of Object.entries(SYSTEM_ROLES)) {
    const existing = await db.select().from(s.roles).where(eq(s.roles.key, key));
    let roleId = existing[0]?.id;
    if (!roleId) {
      [{ id: roleId }] = await db.insert(s.roles).values({ key, name: r.name, description: r.description, isSystem: true }).returning({ id: s.roles.id });
      for (const p of r.permissions) await db.insert(s.rolePermissions).values({ roleId, permissionId: permId.get(p)! }).onConflictDoNothing();
    } else if (key === "super_admin") {
      // super admin always has every permission (incl. newly added ones)
      for (const p of r.permissions) await db.insert(s.rolePermissions).values({ roleId, permissionId: permId.get(p)! }).onConflictDoNothing();
    }
  }
  console.log("✔ roles & permissions");
}

async function seedSettings() {
  for (const [key, value] of Object.entries(SETTINGS_DEFAULTS)) {
    await db.insert(s.websiteSettings).values({ key, value }).onConflictDoNothing();
  }
  const [{ n }] = await sql`select count(*)::int as n from navigation_items`;
  if (n === 0) {
    const nav: [string, string, string][] = [
      ["header", "Home", "/"],
      ["header", "About Us", "/about"],
      ["header", "Programs", "/programs"],
      ["header", "Learning Experience", "/#learning-experience"],
      ["header", "Our Tutors", "/about#tutors"],
      ["header", "News & Insights", "/news"],
      ["header", "Contact", "/contact"],
      ["footer_explore", "Tentang Kami", "/about"],
      ["footer_explore", "Learning Resources", "/resources"],
      ["footer_explore", "News & Activities", "/news"],
      ["footer_explore", "Kontak", "/contact"],
      ["footer_explore", "Student Portal", "/student/login"],
    ];
    await db.insert(s.navigationItems).values(nav.map(([location, label, href], i) => ({ location, label, href, sortOrder: i })));
  }
  console.log("✔ settings & navigation");
}

type Sec = { key: string; type: string; eyebrow?: string; title?: string; subtitle?: string; body?: string; imageUrl?: string; data?: Record<string, unknown> };

async function seedPage(key: string, title: string, seoDescription: string, sections: Sec[]) {
  let [page] = await db.select().from(s.pages).where(eq(s.pages.key, key));
  if (!page) [page] = await db.insert(s.pages).values({ key, title, seoDescription }).returning();
  for (const [i, sec] of sections.entries()) {
    await db
      .insert(s.pageSections)
      .values({ pageId: page.id, sortOrder: i, enabled: true, data: {}, ...sec })
      .onConflictDoNothing();
  }
}

const wa = (msg: string) => `https://wa.me/${SETTINGS_DEFAULTS.whatsappNumber}?text=${encodeURIComponent(msg)}`;

async function seedPages() {
  await seedPage("home", "Beranda", SETTINGS_DEFAULTS.seoDescription, [
    {
      key: "hero",
      type: "hero",
      eyebrow: "NW Global English Academy",
      title: "Your English Journey Starts Here.",
      subtitle: "Build confidence, master communication, and unlock global opportunities with NW Global English Academy.",
      imageUrl: "/images/brand/hero-tutor.jpg",
      data: {
        primaryCta: { label: "Explore Our Programs", href: "/programs" },
        secondaryCta: { label: "Join Our Academy", href: wa("Halo NW Global English Academy, saya ingin mendaftar.") },
        badges: ["Small class · maks. 5 siswa", "Tutor lulusan universitas Eropa", "Sertifikat di setiap level"],
        imageCaption: "Tutor NW Global English Academy",
      },
    },
    {
      key: "highlights",
      type: "highlights",
      eyebrow: "Why NW Global",
      title: "Belajar lebih fokus, berkembang lebih terarah",
      subtitle: "Pendekatan belajar yang dirancang agar setiap siswa mendapat perhatian dan kemajuan yang nyata.",
      data: {
        items: [
          { icon: "Users", title: "Small Class", text: "Maksimal 5 siswa per kelas agar setiap siswa mendapat perhatian personal dan lebih banyak kesempatan berlatih." },
          { icon: "GraduationCap", title: "Experienced Tutors", text: "Tutor dengan pengalaman studi magister di universitas Eropa melalui beasiswa internasional." },
          { icon: "BookOpenCheck", title: "Structured Learning", text: "Materi berjenjang per level dengan buku, worksheet, dan target belajar yang jelas." },
          { icon: "TrendingUp", title: "Learning Progress", text: "Evaluasi berkala dan laporan perkembangan agar kemajuan siswa terpantau." },
          { icon: "Globe2", title: "International Insight", text: "Wawasan studi lanjut, beasiswa, dan pengalaman global langsung dari tutor." },
        ],
      },
    },
    {
      key: "about",
      type: "about",
      eyebrow: "About NW Global English",
      title: "Lembaga bahasa Inggris dengan perspektif global",
      body: "<p>NW Global English Academy adalah lembaga kursus bahasa Inggris yang berfokus pada pembelajaran terstruktur dalam kelas kecil. Kami membantu anak-anak, remaja, hingga peserta persiapan tes internasional membangun kepercayaan diri berbahasa Inggris dan membuka peluang global.</p>",
      imageUrl: "/images/brand/hero-tutor.jpg",
      data: {
        points: ["Kelas kecil maksimal 5 siswa", "Materi terstruktur per level", "Evaluasi & sertifikat kelulusan", "Mentoring studi lanjut & beasiswa"],
        cta: { label: "Tentang kami", href: "/about" },
      },
    },
    { key: "programs", type: "programs", eyebrow: "Our Programs", title: "Pilih program sesuai kebutuhanmu", subtitle: "Semua program sudah termasuk materi belajar, evaluasi perkembangan, dan sertifikat kelulusan." },
    {
      key: "experience",
      type: "features",
      eyebrow: "Learning Experience",
      title: "Pengalaman belajar yang personal dan terarah",
      subtitle: "Setiap pertemuan dirancang agar siswa aktif berbicara, memahami, dan berkembang.",
      data: {
        anchor: "learning-experience",
        items: [
          { icon: "Users", title: "Small Class", text: "Kelas kecil membuat suasana belajar lebih nyaman dan interaktif." },
          { icon: "MessagesSquare", title: "Interactive Learning", text: "Diskusi, permainan, dan praktik percakapan di setiap pertemuan." },
          { icon: "Library", title: "Structured Materials", text: "Course book, worksheet, dan materi digital yang tersusun per level." },
          { icon: "ClipboardCheck", title: "Regular Assessment", text: "Evaluasi berkala untuk mengukur pemahaman dan kemajuan." },
          { icon: "HeartHandshake", title: "Tutor Guidance", text: "Tutor mendampingi dan memberi umpan balik secara personal." },
          { icon: "LineChart", title: "Progress Report", text: "Laporan perkembangan belajar dan sertifikat di akhir level." },
        ],
      },
    },
    { key: "tutors", type: "tutors", eyebrow: "Meet Our Tutors", title: "Belajar bersama tutor berpengalaman internasional", subtitle: "Tutor kami menempuh studi magister di Eropa melalui beasiswa dan siap berbagi pengalaman globalnya." },
    { key: "resources", type: "resources", eyebrow: "Learning Resources", title: "Belajar gratis bersama NW Global", subtitle: "Tips vocabulary, grammar, speaking, hingga persiapan IELTS & TOEFL.", data: { limit: 3 } },
    { key: "news", type: "news", eyebrow: "News & Insights", title: "Kabar terbaru dari NW Global", subtitle: "Kegiatan, pengumuman, dan insight seputar belajar bahasa Inggris.", data: { limit: 3 } },
    { key: "testimonials", type: "testimonials", eyebrow: "Testimonials", title: "Cerita siswa NW Global", subtitle: "Pengalaman belajar dari siswa dan orang tua." },
    { key: "faq", type: "faq", eyebrow: "FAQ", title: "Pertanyaan yang sering diajukan", subtitle: "Belum menemukan jawabannya? Hubungi kami melalui WhatsApp.", data: { limit: 8 } },
    {
      key: "cta",
      type: "cta",
      title: "Ready to Expand Your World?",
      subtitle: "Konsultasikan kebutuhan belajar Anda atau putra-putri Anda. Tutor kami akan membantu menentukan program dan level yang tepat.",
      data: {
        primaryCta: { label: "Chat via WhatsApp", href: wa("Halo NW Global English Academy, saya ingin konsultasi program.") },
        secondaryCta: { label: "Lihat program", href: "/programs" },
      },
    },
  ]);

  await seedPage("about", "Tentang Kami", "Profil, visi, misi, dan filosofi pembelajaran NW Global English Academy.", [
    {
      key: "intro",
      type: "page_intro",
      eyebrow: "About Us",
      title: "Learn English. Expand Your World.",
      subtitle: "Kami percaya kemampuan berbahasa Inggris adalah jembatan menuju peluang pendidikan dan karier global.",
      imageUrl: "/images/brand/hero-tutor.jpg",
    },
    {
      key: "profile",
      type: "rich_text",
      title: "Profil lembaga",
      body: "<p>NW Global English Academy adalah lembaga kursus bahasa Inggris di Mangkutana yang menghadirkan pembelajaran terstruktur dalam kelas kecil. Program kami mencakup kelas anak usia dini, sekolah dasar, remaja, hingga persiapan TOEFL dan IELTS.</p><p>Pengajar kami menempuh pendidikan magister di Eropa melalui beasiswa internasional, sehingga siswa tidak hanya belajar bahasa, tetapi juga memperoleh wawasan tentang studi lanjut dan beasiswa.</p>",
    },
    {
      key: "vision_mission",
      type: "vision_mission",
      title: "Visi & Misi",
      data: {
        vision: "Menjadi lembaga bahasa Inggris yang membantu generasi muda percaya diri berkomunikasi dan siap meraih peluang global.",
        mission: [
          "Menyelenggarakan pembelajaran bahasa Inggris yang terstruktur, interaktif, dan menyenangkan.",
          "Menjaga kelas tetap kecil agar setiap siswa mendapat perhatian personal.",
          "Memberikan evaluasi berkala dan umpan balik yang jelas tentang perkembangan siswa.",
          "Berbagi wawasan studi lanjut dan beasiswa internasional.",
        ],
      },
    },
    {
      key: "philosophy",
      type: "rich_text",
      title: "Filosofi pembelajaran",
      body: "<p>Bahasa dipelajari dengan digunakan. Karena itu setiap kelas memberi ruang yang luas bagi siswa untuk berbicara, mencoba, dan membuat kesalahan dengan aman, didampingi tutor yang memberikan umpan balik secara personal.</p>",
    },
    {
      key: "advantages",
      type: "highlights",
      title: "Keunggulan kami",
      data: {
        items: [
          { icon: "Users", title: "Small Class", text: "Maksimal 5 siswa per kelas." },
          { icon: "GraduationCap", title: "Tutor Berpengalaman", text: "Lulusan magister universitas Eropa dengan beasiswa internasional." },
          { icon: "Award", title: "Sertifikat", text: "Sertifikat kelulusan dan laporan perkembangan di setiap level." },
          { icon: "Globe2", title: "Wawasan Global", text: "Mentoring studi lanjut dan beasiswa." },
        ],
      },
    },
    {
      key: "methods",
      type: "features",
      title: "Metode pembelajaran",
      data: {
        items: [
          { icon: "MessagesSquare", title: "Communicative", text: "Fokus pada praktik berbicara dan mendengar dalam konteks sehari-hari." },
          { icon: "Gamepad2", title: "Fun Learning", text: "Lagu, permainan, dan cerita untuk kelas anak." },
          { icon: "Target", title: "Goal-oriented", text: "Target belajar jelas per level dan per pertemuan." },
          { icon: "ClipboardCheck", title: "Assessment", text: "Evaluasi berkala dan ujian akhir level." },
        ],
      },
    },
    { key: "tutors", type: "tutors", title: "Profil pengajar", subtitle: "Tutor profesional dengan pengalaman pendidikan internasional.", data: { anchor: "tutors" } },
    { key: "gallery", type: "gallery", title: "Galeri kegiatan", subtitle: "Dokumentasi kegiatan belajar di NW Global English Academy." },
  ]);

  await seedPage("contact", "Kontak", "Hubungi NW Global English Academy: alamat, WhatsApp, dan formulir pertanyaan.", [
    { key: "intro", type: "page_intro", eyebrow: "Contact", title: "Mari berdiskusi tentang rencana belajarmu", subtitle: "Konsultasi gratis untuk menentukan program dan level yang tepat. Kami akan membalas secepatnya." },
  ]);
  await seedPage("programs", "Program", "Program kursus bahasa Inggris NW Global English Academy: Kindergarten, Elementary, Teens, TOEFL & IELTS.", [
    { key: "intro", type: "page_intro", eyebrow: "Our Programs", title: "Program belajar untuk setiap tahap", subtitle: "Dari anak usia dini hingga persiapan tes internasional — semua dalam kelas kecil yang fokus." },
  ]);
  await seedPage("resources", "Learning Resources", "Artikel dan tips gratis belajar bahasa Inggris: vocabulary, grammar, speaking, IELTS, TOEFL, beasiswa.", [
    { key: "intro", type: "page_intro", eyebrow: "Learning Resources", title: "Sumber belajar bahasa Inggris gratis", subtitle: "Tips praktis dari tutor NW Global untuk belajar mandiri." },
  ]);
  await seedPage("news", "News & Activities", "Kegiatan, pengumuman, dan kabar terbaru NW Global English Academy.", [
    { key: "intro", type: "page_intro", eyebrow: "News & Activities", title: "Kabar dari NW Global", subtitle: "Kegiatan kelas, event, workshop, dan pengumuman lembaga." },
  ]);
  console.log("✔ pages & sections");
}

const FACILITIES = ["Course book", "Worksheet", "Buku vocabulary / conversation (sesuai program)", "ID card siswa", "Evaluasi perkembangan", "Sertifikat kelulusan"];

async function seedPrograms() {
  const programs = [
    {
      slug: "kindergarten",
      name: "Kindergarten Program",
      tagline: "Learn English Through Fun!",
      category: "Anak-anak",
      shortDescription: "Mengenal bahasa Inggris sejak dini melalui lagu, permainan, dan cerita yang menyenangkan.",
      description: "<p>Program untuk anak usia dini yang mengenalkan bahasa Inggris secara menyenangkan melalui lagu, permainan, dan cerita. Anak belajar kosakata dan ungkapan sederhana dalam suasana kelas kecil yang hangat.</p>",
      targetAudience: "Anak usia dini (TK)",
      imageUrl: "/images/programs/kindergarten.jpg",
      learningOutcomes: ["Mengenal kosakata dasar sehari-hari", "Berani mengucapkan ungkapan sederhana", "Terbiasa mendengar bahasa Inggris"],
      levels: ["Level 1"],
    },
    {
      slug: "elementary",
      name: "Elementary Program",
      tagline: "Build Your English Foundation.",
      category: "Dasar",
      shortDescription: "Membangun fondasi bahasa Inggris secara bertahap: speaking, vocabulary, dan grammar dasar.",
      description: "<p>Program untuk siswa sekolah dasar yang membangun kemampuan dasar bahasa Inggris secara bertahap — speaking, listening, vocabulary, hingga grammar dasar — dengan materi yang terstruktur per level.</p>",
      targetAudience: "Siswa sekolah dasar",
      imageUrl: "/images/programs/elementary.jpg",
      learningOutcomes: ["Memperkenalkan diri dan bercakap sederhana", "Menguasai kosakata tematik", "Memahami pola kalimat dasar"],
      levels: ["Level 1"],
    },
    {
      slug: "teens",
      name: "Teens Program",
      tagline: "Speak More. Be More Confident.",
      category: "Remaja",
      shortDescription: "Membangun kepercayaan diri berbahasa Inggris untuk percakapan sehari-hari dan kebutuhan akademik.",
      description: "<p>Program untuk remaja yang berfokus pada kepercayaan diri berbicara, pemahaman bacaan, dan kemampuan menulis untuk kebutuhan sehari-hari maupun akademik.</p>",
      targetAudience: "Siswa SMP & SMA",
      imageUrl: "/images/programs/teens.jpg",
      learningOutcomes: ["Berbicara lebih lancar dan percaya diri", "Memahami teks bacaan akademik", "Menulis paragraf yang runtut"],
      levels: ["Level 1"],
    },
    {
      slug: "toefl-ielts-preparation",
      name: "TOEFL & IELTS Preparation",
      tagline: "Prepare with Purpose.",
      category: "Persiapan Tes",
      shortDescription: "Persiapan intensif TOEFL/IELTS untuk kebutuhan akademik, beasiswa, dan studi ke luar negeri.",
      description: "<p>Program persiapan tes intensif yang mencakup Listening, Reading, Writing, Speaking, dan Grammar, dilengkapi latihan mock test serta mentoring beasiswa dan studi lanjut.</p>",
      targetAudience: "Pelajar, mahasiswa, dan profesional yang menyiapkan tes TOEFL/IELTS",
      imageUrl: "/images/programs/toefl-ielts.jpg",
      learningOutcomes: ["Memahami format & strategi tes", "Meningkatkan skor di keempat skill", "Siap mendaftar beasiswa & studi lanjut"],
      levels: ["TOEFL Preparation", "IELTS Preparation"],
      facilities: ["Materi persiapan tes", "Latihan soal & mock test", "Mentoring beasiswa", "Evaluasi perkembangan", "Sertifikat"],
    },
  ];
  for (const [i, p] of programs.entries()) {
    const existing = await db.select().from(s.programs).where(eq(s.programs.slug, p.slug));
    if (existing.length) continue;
    const isTest = p.slug === "toefl-ielts-preparation";
    const [row] = await db
      .insert(s.programs)
      .values({
        slug: p.slug,
        name: p.name,
        tagline: p.tagline,
        category: p.category,
        shortDescription: p.shortDescription,
        description: p.description,
        targetAudience: p.targetAudience,
        imageUrl: p.imageUrl,
        duration: isTest ? "Hubungi kami" : "2 bulan per level",
        meetings: isTest ? "Hubungi kami" : "16 pertemuan (2× seminggu)",
        priceLabel: "Hubungi kami untuk informasi biaya terbaru",
        levelInfo: p.levels.join(", "),
        facilities: p.facilities ?? FACILITIES,
        learningOutcomes: p.learningOutcomes,
        registrationInfo: "Pendaftaran melalui WhatsApp atau datang langsung ke lokasi. Kuota terbatas maksimal 5 siswa per kelas.",
        status: "published",
        featured: i === 1,
        sortOrder: i,
      })
      .returning();
    await db.insert(s.levels).values(p.levels.map((name, j) => ({ programId: row.id, name, code: `L${j + 1}`, sortOrder: j })));
  }
  console.log("✔ programs & levels");
}

async function seedTutors() {
  const tutors = [
    {
      slug: "dwi-nining-lestari",
      honorific: "Miss",
      name: "Dwi Nining Lestari",
      headline: "English Tutor · IELTS 7.0 · TOEFL 610",
      photoUrl: "/images/tutors/dwi-nining-lestari.jpg",
      education: [{ degree: "Master's Degree", institution: "Jagiellonian University", country: "Poland" }],
      certifications: [
        { name: "IELTS", score: "7.0", verified: true },
        { name: "TOEFL", score: "610", verified: true },
      ],
      achievements: ["Polish Government Scholarship"],
      expertise: ["General English", "IELTS & TOEFL Preparation", "Scholarship Mentoring"],
      socialLinks: [{ platform: "instagram", url: "https://www.instagram.com/dwinlstari/", label: "@dwinlstari" }],
    },
    {
      slug: "hasan-abdul-wafi",
      honorific: "Mr.",
      name: "Hasan Abdul Wafi",
      headline: "English Tutor · IELTS 6.5 · LPDP Awardee",
      photoUrl: "/images/tutors/hasan-abdul-wafi.jpg",
      education: [{ degree: "Master's Degree", institution: "University of Innsbruck", country: "Austria" }],
      certifications: [{ name: "IELTS", score: "6.5", verified: true }],
      achievements: ["LPDP Scholarship Awardee"],
      expertise: ["General English", "IELTS Preparation", "Study Abroad & Scholarship Insight"],
      socialLinks: [{ platform: "instagram", url: "https://www.instagram.com/wafi_aden/", label: "@wafi_aden" }],
    },
  ];
  for (const [i, t] of tutors.entries()) {
    await db.insert(s.tutors).values({ ...t, sortOrder: i, status: "active", showOnWebsite: true }).onConflictDoNothing();
  }
  console.log("✔ tutors");
}

async function seedCategories() {
  const resource = ["Vocabulary", "Grammar", "Speaking", "Listening", "Reading", "Writing", "TOEFL", "IELTS", "Scholarship", "Study Abroad"];
  const news = ["Kegiatan", "Event", "Workshop", "Achievement", "Announcement"];
  const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  for (const [i, name] of resource.entries()) await db.insert(s.categories).values({ type: "resource", slug: slug(name), name, sortOrder: i }).onConflictDoNothing();
  for (const [i, name] of news.entries()) await db.insert(s.categories).values({ type: "news", slug: slug(name), name, sortOrder: i }).onConflictDoNothing();
  console.log("✔ categories");
}

async function seedFaqs() {
  const [{ n }] = await sql`select count(*)::int as n from faqs`;
  if (n > 0) return;
  const faqs: [string, string, string][] = [
    ["program", "Bagaimana cara memilih program atau level yang tepat?", "Kami menyediakan konsultasi gratis sebelum mendaftar. Tutor akan membantu menilai kemampuan awal siswa agar ditempatkan di program dan level yang sesuai."],
    ["program", "Berapa jumlah siswa dalam satu kelas?", "Kami menerapkan small class dengan maksimal 5 siswa per kelas agar setiap siswa mendapat perhatian personal."],
    ["biaya", "Apakah biaya sudah termasuk buku dan fasilitas?", "Ya. Biaya per level sudah termasuk course book, worksheet, buku vocabulary/conversation sesuai program, ID card, evaluasi perkembangan, dan sertifikat kelulusan. Hubungi kami untuk informasi biaya terbaru."],
    ["jadwal", "Bagaimana jadwal belajarnya?", "Kelas reguler berlangsung 2 kali seminggu. Hari dan jam belajar diumumkan sebelum batch baru dimulai dan diatur di luar jam sekolah (sore atau malam)."],
    ["sertifikat", "Apakah ada sertifikat setelah selesai belajar?", "Ya. Siswa memperoleh sertifikat kelulusan dan laporan perkembangan belajar setelah menyelesaikan satu level dan evaluasi akhir."],
    ["level", "Apakah anak yang belum pernah belajar bahasa Inggris bisa ikut?", "Bisa. Kindergarten Program untuk anak usia dini dan Elementary Program untuk anak usia sekolah dasar dirancang untuk pemula."],
    ["program", "Siapa yang mengajar di NW Global English Academy?", "Kelas diampu oleh Miss Dwi Nining Lestari dan Mr. Hasan Abdul Wafi, lulusan magister universitas di Eropa melalui beasiswa internasional."],
    ["program", "Apa saja yang dipelajari di kelas TOEFL & IELTS?", "Persiapan intensif Listening, Reading, Writing, Speaking, dan Grammar, latihan mock test, serta mentoring beasiswa dan studi lanjut."],
    ["jadwal", "Bagaimana jika siswa tidak hadir?", "Tidak ada kelas pengganti khusus, namun tutor akan memberikan materi susulan atau worksheet tambahan."],
    ["pendaftaran", "Di mana lokasi kelas dan bagaimana cara mendaftar?", "Kelas berlangsung tatap muka di Jl. Tambang C, Lorong 4, Wonorejo Timur, Mangkutana. Pendaftaran melalui WhatsApp atau datang langsung. Kuota terbatas."],
    ["portal", "Bagaimana cara mengakses Student Portal?", "Setelah terdaftar, admin akan memberikan token aktivasi. Buka Student Portal, pilih \"Aktivasi akun\", masukkan token, lalu buat password Anda sendiri. Selanjutnya login menggunakan Student ID atau email dan password."],
  ];
  await db.insert(s.faqs).values(faqs.map(([category, question, answer], i) => ({ category, question, answer, sortOrder: i, status: "published" as const })));
  console.log("✔ faqs");
}

async function seedArticles() {
  const [{ n }] = await sql`select count(*)::int as n from articles`;
  if (n > 0) return;
  const cats = await db.select().from(s.categories);
  const cat = (slug: string) => cats.find((c) => c.type === "resource" && c.slug === slug)?.id ?? null;
  const now = new Date();
  const items = [
    {
      slug: "5-cara-menambah-vocabulary-setiap-hari",
      title: "5 Cara Menambah Vocabulary Bahasa Inggris Setiap Hari",
      categoryId: cat("vocabulary"),
      excerpt: "Kosakata bertambah bukan karena menghafal daftar panjang, tetapi karena kebiasaan kecil yang konsisten.",
      content:
        "<p>Menambah kosakata tidak harus dengan menghafal daftar kata yang panjang. Kebiasaan kecil yang dilakukan setiap hari justru lebih efektif.</p><h2>1. Belajar kata dalam konteks</h2><p>Catat kata baru bersama contoh kalimatnya, bukan hanya artinya. Contoh: <em>borrow</em> → <em>Can I borrow your pen?</em></p><h2>2. Gunakan sistem kartu (flashcard)</h2><p>Tulis kata di satu sisi dan contoh kalimat di sisi lain. Ulangi kartu yang sulit lebih sering.</p><h2>3. Kelompokkan berdasarkan tema</h2><p>Pelajari kata yang saling berhubungan, misalnya <em>kitchen, stove, fridge, cupboard</em>. Otak lebih mudah mengingat kelompok kata.</p><h2>4. Pakai kata baru hari itu juga</h2><p>Buat tiga kalimat tentang dirimu menggunakan kata baru. Kata yang dipakai akan lebih lama diingat.</p><h2>5. Baca dan dengarkan sesuatu yang kamu sukai</h2><p>Lirik lagu, komik, atau video pendek berbahasa Inggris membuat belajar terasa ringan.</p><blockquote>Target sederhana: 5 kata baru per hari = lebih dari 1.800 kata dalam setahun.</blockquote>",
    },
    {
      slug: "simple-present-vs-present-continuous",
      title: "Simple Present vs Present Continuous: Kapan Dipakai?",
      categoryId: cat("grammar"),
      excerpt: "Dua tenses yang sering tertukar. Kenali fungsinya dengan contoh sederhana.",
      content:
        "<p>Simple present dan present continuous sama-sama membicarakan masa sekarang, tetapi fungsinya berbeda.</p><h2>Simple Present</h2><p>Dipakai untuk kebiasaan, fakta, dan jadwal.</p><ul><li><em>I go to school every day.</em></li><li><em>Water boils at 100°C.</em></li><li><em>The class starts at 4 p.m.</em></li></ul><h2>Present Continuous</h2><p>Dipakai untuk kegiatan yang sedang berlangsung sekarang atau rencana yang sudah pasti.</p><ul><li><em>I am studying English now.</em></li><li><em>We are visiting grandma tomorrow.</em></li></ul><h2>Kata kunci</h2><table><thead><tr><th>Simple Present</th><th>Present Continuous</th></tr></thead><tbody><tr><td>every day, usually, always, often</td><td>now, right now, at the moment, today</td></tr></tbody></table><p class=\"tip\">Latihan: ubah kalimat <em>She reads a book</em> menjadi bentuk present continuous.</p>",
    },
    {
      slug: "tips-ielts-speaking-part-1",
      title: "Tips Menjawab IELTS Speaking Part 1",
      categoryId: cat("ielts"),
      excerpt: "Part 1 adalah kesempatan membangun kesan pertama. Jawab natural, lengkap, dan tidak terlalu singkat.",
      content:
        "<p>Pada IELTS Speaking Part 1, penguji menanyakan topik sehari-hari seperti tempat tinggal, pekerjaan atau studi, dan hobi.</p><h2>Jawab dengan pola A + R + E</h2><ul><li><strong>Answer</strong> — jawab langsung.</li><li><strong>Reason</strong> — beri alasan.</li><li><strong>Example</strong> — tambahkan contoh singkat.</li></ul><p><em>Do you like reading?</em> → <em>Yes, I do. Reading helps me relax after a long day. For example, I usually read a short story before going to bed.</em></p><h2>Hindari jawaban satu kata</h2><p>Jawaban \"Yes\" atau \"No\" saja membuat penguji sulit menilai kemampuanmu.</p><h2>Jangan menghafal jawaban</h2><p>Jawaban hafalan terdengar tidak natural. Latih ide, bukan kalimat.</p>",
    },
  ];
  await db.insert(s.articles).values(
    items.map((a) => ({ ...a, type: "resource" as const, status: "published" as const, publishedAt: now, authorName: "Tim NW Global English", thumbnailUrl: null })),
  );
  console.log("✔ starter learning resources");
}

async function main() {
  await seedRbac();
  await seedSettings();
  await seedPages();
  await seedPrograms();
  await seedTutors();
  await seedCategories();
  await seedFaqs();
  await seedArticles();
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const [{ n }] = await sql`select count(*)::int as n from user_roles ur join roles r on r.id = ur.role_id where r.key = 'super_admin'`;
    if (n === 0) {
      const { createSuperAdmin } = await import("./create-admin");
      await createSuperAdmin(process.env.ADMIN_EMAIL, process.env.ADMIN_NAME || "Super Admin", process.env.ADMIN_PASSWORD);
      // bootstrap password came from an env var: force a change on first login
      await sql`update users set must_change_password = true where lower(email) = ${process.env.ADMIN_EMAIL.toLowerCase()}`;
    }
  }
}

main()
  .then(() => console.log("✔ Seed complete"))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
