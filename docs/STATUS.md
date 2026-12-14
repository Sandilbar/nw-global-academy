# Status Fitur

## Selesai
**Website publik** — Beranda, Tentang, Program (+detail), Resources & News (+detail, kategori, pencarian), Kontak (formulir tersimpan ke admin), sitemap, robots, JSON-LD, 404/500. Semua konten diambil dari CMS (halaman & section, navigasi, pengaturan).

**Student Portal** — aktivasi token → buat password, login, dashboard, kursus & materi (PDF viewer, video, audio, embed, tautan; unduh hanya bila diizinkan), progres materi, tugas (teks/tautan/file), quiz bertimer dengan autosave & penilaian otomatis, progres & nilai, jadwal, pengumuman, profil & ganti password.

**Admin** — dashboard, siswa (pendaftaran, wali, reset akun), token (per siswa/kelas/batch/program, cabut), program/level/kelas/tutor/jadwal, course builder (modul, materi, resource), tugas & penilaian pengumpulan, quiz/ujian (bank soal, penilaian esai manual), nilai (otomatis + manual), progres per kelas, artikel/news/kategori/pengumuman/FAQ/testimoni/event/galeri, halaman & navigasi, media library, pengaturan, user & role kustom, log audit, pesan masuk.

## Data demo
`npm run db:seed:demo` membuat 1 siswa, kelas, kursus, tugas & quiz bertanda `[DEMO]`/`is_demo` dan mencetak token aktivasi sekali. Menolak berjalan di database non-lokal kecuali `ALLOW_DEMO_SEED=1`. Hapus dengan `npm run db:demo:clean`.

## Keterbatasan / belum
- Tidak ada pengiriman email/WhatsApp otomatis (token & password sementara diserahkan admin secara manual).
- Belum ada ekspor nilai (CSV/PDF) dan sertifikat.
- Notifikasi hanya di dalam aplikasi.
- Uji E2E otomatis (Playwright) belum dibuat; uji alur dilakukan manual (TESTING.md).
- Harga, jadwal, kuota, statistik, dan testimoni sengaja tidak diisi — lihat CONTENT-NOTES.md.
