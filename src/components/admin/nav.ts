import type { Permission } from "@/lib/auth/permissions";

export type NavItem = { label: string; href: string; perm: Permission; icon: string };
export type NavGroup = { label: string; items: NavItem[] };

/** Admin sidebar. Items are hidden when the user lacks `perm` — the page/action ALSO checks it server-side. */
export const ADMIN_NAV: NavGroup[] = [
  { label: "Ringkasan", items: [{ label: "Dashboard", href: "/admin/dashboard", perm: "dashboard.view", icon: "LayoutDashboard" }] },
  {
    label: "Siswa & Akademik",
    items: [
      { label: "Siswa", href: "/admin/students", perm: "students.view", icon: "Users" },
      { label: "Token Aktivasi", href: "/admin/tokens", perm: "tokens.manage", icon: "KeyRound" },
      { label: "Kelas", href: "/admin/classes", perm: "students.view", icon: "School" },
      { label: "Jadwal", href: "/admin/schedules", perm: "academics.manage", icon: "CalendarDays" },
      { label: "Program", href: "/admin/programs", perm: "academics.manage", icon: "GraduationCap" },
      { label: "Level", href: "/admin/levels", perm: "academics.manage", icon: "Layers" },
      { label: "Tutor", href: "/admin/tutors", perm: "academics.manage", icon: "UserRoundCheck" },
    ],
  },
  {
    label: "Pembelajaran",
    items: [
      { label: "Course & Materi", href: "/admin/courses", perm: "learning.manage", icon: "BookOpen" },
      { label: "Lessons", href: "/admin/lessons", perm: "learning.manage", icon: "FileText" },
      { label: "Resources", href: "/admin/resources", perm: "learning.manage", icon: "Paperclip" },
      { label: "Tugas", href: "/admin/assignments", perm: "assignments.manage", icon: "ClipboardList" },
      { label: "Pengumpulan", href: "/admin/submissions", perm: "submissions.review", icon: "Inbox" },
      { label: "Kuis & Assessment", href: "/admin/assessments", perm: "assessments.manage", icon: "ListChecks" },
      { label: "Nilai", href: "/admin/grades", perm: "grades.manage", icon: "Award" },
      { label: "Progres Siswa", href: "/admin/progress", perm: "progress.view", icon: "TrendingUp" },
    ],
  },
  {
    label: "Website",
    items: [
      { label: "Halaman Website", href: "/admin/pages", perm: "website.manage", icon: "PanelsTopLeft" },
      { label: "Learning Resources", href: "/admin/articles", perm: "articles.manage", icon: "Newspaper" },
      { label: "Berita & Kegiatan", href: "/admin/news", perm: "articles.manage", icon: "Megaphone" },
      { label: "Kategori & Tag", href: "/admin/categories", perm: "articles.manage", icon: "Tags" },
      { label: "Pengumuman", href: "/admin/announcements", perm: "announcements.manage", icon: "BellRing" },
      { label: "FAQ", href: "/admin/faqs", perm: "website.manage", icon: "CircleHelp" },
      { label: "Testimoni", href: "/admin/testimonials", perm: "website.manage", icon: "Quote" },
      { label: "Event", href: "/admin/events", perm: "website.manage", icon: "CalendarHeart" },
      { label: "Galeri", href: "/admin/gallery", perm: "website.manage", icon: "Images" },
      { label: "Media Library", href: "/admin/media", perm: "media.manage", icon: "FolderOpen" },
      { label: "Pesan Masuk", href: "/admin/inquiries", perm: "inquiries.view", icon: "Mail" },
    ],
  },
  {
    label: "Sistem",
    items: [
      { label: "Pengaturan", href: "/admin/settings", perm: "settings.manage", icon: "Settings" },
      { label: "Pengguna & Role", href: "/admin/users", perm: "users.manage", icon: "ShieldCheck" },
      { label: "Audit Log", href: "/admin/audit-logs", perm: "audit.view", icon: "ScrollText" },
    ],
  },
];
