# Status Fitur

## Selesai
**Website publik** — Beranda, Tentang, Program (+detail), Resources & News (+detail, kategori, pencarian), Kontak (formulir tersimpan ke admin), sitemap, robots, JSON-LD, 404/500. Semua konten diambil dari CMS (halaman & section, navigasi, pengaturan).

**Student Portal** — aktivasi token → buat password, login, dashboard, kursus & materi (PDF viewer, video, audio, embed, tautan; unduh hanya bila diizinkan), progres materi, tugas (teks/tautan/file), quiz bertimer dengan autosave & penilaian otomatis, progres & nilai, jadwal, pengumuman, profil & ganti password.

**Admin** — dashboard, siswa (pendaftaran, wali, reset akun), token (per siswa/kelas/batch/program, cabut), program/level/kelas/tutor/jadwal, course builder (modul, materi, resource), tugas & penilaian pengumpulan, quiz/ujian (bank soal, penilaian esai manual), nilai (otomatis + manual), progres per kelas, artikel/news/kategori/pengumuman/FAQ/testimoni/event/galeri, halaman & navigasi, media library, pengaturan, user & role kustom, log audit, pesan masuk.

## Konten awal (bisa langsung diedit)
Diisi sekali per database oleh seed (`scripts/starter-content.ts`) dan tidak menimpa data yang sudah ada:
- 5 kursus siap pakai (Kindergarten L1, Elementary L1, Teens L1, TOEFL ITP, IELTS Academic), masing-masing 3 modul × 2 materi.
- 1 tugas dan 1 quiz per kursus (status **draft**: atur kelas & deadline lalu publish).
- 1 kelas berstatus *planned* per level (atur tutor & jadwal), pengumuman selamat datang untuk siswa, 3 artikel tambahan, 1 draf berita pendaftaran.
- Sengaja tidak diisi: testimoni, event, galeri, jadwal, siswa — harus data asli.

## Data demo
`npm run db:seed:demo` membuat 1 siswa, kelas, kursus, tugas & quiz bertanda `[DEMO]`/`is_demo` dan mencetak token aktivasi sekali. Menolak berjalan di database non-lokal kecuali `ALLOW_DEMO_SEED=1`. Hapus dengan `npm run db:demo:clean`.

## Keterbatasan / belum
- Tidak ada pengiriman email/WhatsApp otomatis (token & password sementara diserahkan admin secara manual).
- Belum ada ekspor nilai (CSV/PDF) dan sertifikat.
- Notifikasi hanya di dalam aplikasi.
- Uji E2E otomatis (Playwright) belum dibuat; uji alur dilakukan manual (TESTING.md).
- Harga, jadwal, kuota, statistik, dan testimoni sengaja tidak diisi — lihat CONTENT-NOTES.md.
