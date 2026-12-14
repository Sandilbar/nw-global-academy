# Instalasi & Menjalankan Secara Lokal

## Prasyarat
- Node.js 20.9+ (diuji dengan Node 22 dan 26) dan npm.
- Tidak perlu memasang PostgreSQL: paket `embedded-postgres` menyertakan binary PostgreSQL asli untuk development.
  (Jika sudah punya PostgreSQL sendiri, cukup isi `DATABASE_URL`.)

## Langkah pertama kali
```bash
npm install
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
```
Isi `.env`:
- `SESSION_SECRET` dan `TOKEN_PEPPER` → string acak ≥ 32 karakter. Buat dengan:
  `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
- `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` → akun Super Admin pertama (hanya dipakai bila belum ada Super Admin).

```bash
npm run db:local      # menyalakan PostgreSQL lokal di 127.0.0.1:5433 (data di .data/pg)
npm run setup         # = db:migrate + db:seed (data awal dari website lama + Super Admin)
npm run dev           # http://localhost:3000
```

| URL | Fungsi |
|---|---|
| http://localhost:3000 | Website publik |
| http://localhost:3000/admin/login | Admin CMS & LMS |
| http://localhost:3000/student/login | Student Portal |
| http://localhost:3000/student/activate | Aktivasi akun siswa dengan token |

Hentikan database: `npm run db:local:stop`.

## Membuat Super Admin
Opsi A — saat seed: isi `ADMIN_EMAIL` + `ADMIN_PASSWORD` di `.env`, lalu `npm run db:seed`.
Opsi B — kapan saja:
```bash
npm run admin:create -- --email nama@domain.com --name "Nama Lengkap"
```
Tanpa `ADMIN_PASSWORD`, password sementara yang kuat dibuat otomatis, **ditampilkan sekali**, dan wajib diganti saat login pertama.
Password tidak pernah ditulis di kode.

## Data demo (opsional, terpisah dari data produksi)
```bash
npm run db:seed:demo     # kelas, course, materi, tugas, kuis, siswa & token DEMO (ditandai [DEMO]/is_demo)
npm run db:demo:clean    # menghapus seluruh data demo beserta file-nya
```
Kredensial demo ditulis ke `.data/demo-credentials.json` (tidak di-commit).

## Perintah lain
| Perintah | Keterangan |
|---|---|
| `npm run db:generate` | Membuat migration SQL baru setelah mengubah `src/db/schema.ts` |
| `npm run db:migrate` | Menjalankan migration |
| `npm run db:studio` | Drizzle Studio (melihat isi database) |
| `npm run typecheck` | Pemeriksaan TypeScript |
| `npm test` | Test otomatis (dev server harus berjalan untuk test HTTP) |
| `npm run build && npm start` | Build & jalankan mode produksi |

## Struktur folder
```
src/app/(public)/     website publik          src/app/admin/        admin CMS & LMS
src/app/student/      student portal          src/app/api/          upload & file privat
src/db/schema.ts      skema database          src/lib/              auth, RBAC, akses, storage, validasi
src/components/ui/    design system           drizzle/              migration SQL
scripts/              db lokal, migrate, seed, create-admin, demo
docs/                 dokumentasi
```
