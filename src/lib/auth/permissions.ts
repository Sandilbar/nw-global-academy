/** Permission catalogue + default role grants. Shared by seed, backend guards and admin navigation.
 *  (No server-only import: the admin sidebar also uses these constants to filter menu items — the
 *  backend ALWAYS re-checks permissions; hiding menu items is never the protection.) */
export const PERMISSIONS = {
  "dashboard.view": { group: "Umum", description: "Melihat dashboard admin" },
  "students.view": { group: "Siswa", description: "Melihat data siswa (tutor: hanya siswa di kelasnya)" },
  "students.manage": { group: "Siswa", description: "Membuat, mengubah, mengarsipkan siswa & pendaftaran" },
  "tokens.manage": { group: "Siswa", description: "Membuat, mencabut, dan mengekspor token aktivasi" },
  "academics.manage": { group: "Akademik", description: "Mengelola program, level, kelas, tutor, jadwal" },
  "learning.manage": { group: "Pembelajaran", description: "Mengelola course, modul, lesson, dan resource" },
  "assignments.manage": { group: "Pembelajaran", description: "Membuat & mengubah tugas" },
  "submissions.review": { group: "Pembelajaran", description: "Memeriksa & menilai pengumpulan tugas" },
  "assessments.manage": { group: "Pembelajaran", description: "Membuat kuis/assessment & menilai jawaban esai" },
  "grades.manage": { group: "Pembelajaran", description: "Melihat & mengubah nilai" },
  "progress.view": { group: "Pembelajaran", description: "Melihat progres belajar siswa" },
  "website.manage": { group: "Website", description: "Mengelola halaman, navigasi, FAQ, testimoni, event, galeri" },
  "articles.manage": { group: "Website", description: "Mengelola artikel resources & berita" },
  "announcements.manage": { group: "Website", description: "Mengelola pengumuman (website & kelas)" },
  "media.manage": { group: "Website", description: "Mengelola media library" },
  "inquiries.view": { group: "Website", description: "Melihat pesan dari formulir kontak" },
  "settings.manage": { group: "Sistem", description: "Mengubah pengaturan website" },
  "users.manage": { group: "Sistem", description: "Mengelola akun admin, role & permission" },
  "audit.view": { group: "Sistem", description: "Melihat audit log" },
  "scope.all_classes": { group: "Sistem", description: "Akses semua kelas & siswa (tanpa ini, tutor hanya melihat kelas yang diampu)" },
} as const;

export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const SYSTEM_ROLES: Record<string, { name: string; description: string; permissions: Permission[] }> = {
  super_admin: {
    name: "Super Admin",
    description: "Akses penuh, termasuk admin, role, pengaturan sistem, dan audit log.",
    permissions: ALL_PERMISSIONS,
  },
  admin: {
    name: "Administrator",
    description: "Mengelola siswa, token, kelas, program, materi, dan konten website.",
    permissions: ALL_PERMISSIONS.filter((p) => !["users.manage", "settings.manage", "audit.view"].includes(p)),
  },
  tutor: {
    name: "Tutor",
    description: "Melihat kelas & siswa yang diampu, mengelola tugas, menilai, memberi feedback.",
    permissions: [
      "dashboard.view",
      "students.view",
      "assignments.manage",
      "submissions.review",
      "assessments.manage",
      "grades.manage",
      "progress.view",
    ],
  },
  content_editor: {
    name: "Content Editor",
    description: "Mengelola konten website publik: halaman, artikel, berita, galeri, pengumuman.",
    permissions: ["dashboard.view", "website.manage", "articles.manage", "announcements.manage", "media.manage", "inquiries.view"],
  },
};
