# Hasil Pengujian

Dijalankan 14 Des 2026 di lingkungan lokal (Windows, PostgreSQL lokal, `next dev` + `next build`). Hanya yang tercantum di sini yang benar-benar dijalankan.

## Otomatis

| Perintah | Hasil |
|---|---|
| `npm run typecheck` (`tsc --noEmit`) | ✅ 0 error |
| `npm run lint` (ESLint, `src scripts tests`) | ✅ 0 error, 0 warning |
| `npm test` (Vitest) | ✅ 15/15 lulus — token aktivasi (format, normalisasi, hash, keunikan), hash & kebijakan password, sanitasi rich text/URL/embed, helper quiz (normalisasi jawaban, deadline), parser CRUD generik |
| `npx next build` | ✅ sukses, semua route terkompilasi |

## Manual / runtime (dev server + data demo)

Data demo dibuat dengan `npm run db:seed:demo` (ditandai `is_demo` / `[DEMO]`, dihapus dengan `npm run db:demo:clean`).

**Website publik** (curl): `/`, `/about`, `/programs`, `/programs/elementary`, `/resources`, `/resources/[slug]`, `/news`, `/contact`, `/sitemap.xml`, `/robots.txt` → 200; slug tidak dikenal → 404.

**Alur siswa** (browser):
1. Aktivasi dengan token yang dihasilkan (diketik huruf kecil dengan spasi) → token valid, nama/program/kelas tampil ✅
2. Buat password → masuk otomatis ke dashboard ✅
3. Buka materi, tandai selesai / batalkan ✅
4. Logout → login ulang dengan ID Siswa + password ✅
5. Quiz: mulai, jawab pilihan ganda/benar-salah/isian, kumpulkan → dinilai otomatis 3/3 (100%, isian " Meet " diterima) ✅
6. Tugas: kumpulkan jawaban teks → status "Menunggu penilaian" ✅

**Admin** (curl dengan sesi Super Admin): semua halaman daftar/baru/detail (dashboard, siswa, token, kelas, kursus, materi, tugas, pengumpulan, quiz, hasil quiz, nilai, progres, media, pengaturan, user & role, serta semua entitas CRUD generik) → 200.

Belum diuji lewat UI: pengiriman form admin satu per satu (menilai tugas, membuat siswa, generate token dari UI, upload dari Media Library), tampilan mobile per halaman, dan unggah file tugas.

## Keamanan (lihat SECURITY-TEST-PLAN.md)

| Uji | Hasil |
|---|---|
| Anonim → `/admin/*`, `/student/*` | 307 ke halaman login ✅ |
| Sesi siswa → `/admin/dashboard`, `/admin/students`, `/admin/users` | 307 ke login admin ✅ |
| File privat `/api/files/{id}` tanpa login | 401 ✅ |
| File privat oleh siswa yang tidak berhak | 404 ✅ |
| File privat oleh admin | 200, `Cache-Control: private, no-store`, CSP `sandbox`, `nosniff` ✅ |
| Upload tanpa login | 403 ✅ |
| Tutor membuka siswa/kelas/pengumpulan/quiz/hasil quiz di luar kelasnya | 404 ✅ |
| Tutor membuka users/settings/media | 307 ke `/admin/forbidden` ✅ |
| Token disimpan sebagai HMAC; token mentah hanya tampil sekali | diverifikasi di kode & tes unit ✅ |
