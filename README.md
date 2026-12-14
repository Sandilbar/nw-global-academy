# NW Global English Academy — Website, CMS & Student Learning Portal

> *Learn English. Expand Your World.* — a professional website for the world, and a dedicated learning space for every student.

Platform digital lengkap untuk NW Global English Academy:

1. **Website publik** — beranda, About, Programs (+ detail), Learning Resources, News & Activities, Contact. Seluruh konten dari CMS.
2. **Student Learning Portal** — aktivasi akun dengan token unik, dashboard, course & lesson (PDF, video, audio, worksheet,
   tautan, embed), progres belajar, tugas, kuis/assessment, jadwal, pengumuman, profil.
3. **Admin CMS & LMS** — siswa, token, kelas, jadwal, program, level, tutor, course/modul/lesson/resource, tugas & penilaian,
   kuis, nilai, progres, halaman website, artikel, berita, pengumuman, FAQ, testimoni, event, galeri, media library,
   pengaturan, pengguna & role (RBAC), audit log.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · PostgreSQL · Drizzle ORM · Netlify.

## Mulai cepat
```bash
npm install
cp .env.example .env     # isi SESSION_SECRET, TOKEN_PEPPER, ADMIN_EMAIL, ADMIN_PASSWORD
npm run db:local         # PostgreSQL lokal (tanpa instalasi)
npm run setup            # migration + data awal + Super Admin
npm run dev              # http://localhost:3000
```

## Dokumentasi
| Dokumen | Isi |
|---|---|
| [docs/SETUP.md](docs/SETUP.md) | Instalasi, environment variables, menjalankan lokal, membuat Super Admin |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Deploy ke Netlify, database, storage, backup, checklist go-live |
| [docs/ADMIN-GUIDE.md](docs/ADMIN-GUIDE.md) | Panduan admin: siswa, token, program, kelas, materi, tugas, progres, konten website |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Arsitektur, skema data, kontrak keamanan & akses |
| [docs/CONTENT-NOTES.md](docs/CONTENT-NOTES.md) | Asal konten awal & data yang sengaja tidak diisi |
| [docs/TESTING.md](docs/TESTING.md) | Hasil pengujian |
| [docs/SECURITY-TEST-PLAN.md](docs/SECURITY-TEST-PLAN.md) | Rencana & cakupan uji keamanan |
| [docs/STATUS.md](docs/STATUS.md) | Fitur selesai & keterbatasan |
