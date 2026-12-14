# Panduan Admin — NW Global English Academy

Login: `/admin/login`. Menu yang tampil menyesuaikan role Anda (Super Admin, Administrator, Tutor, Content Editor).
Semua izin juga diperiksa di server — menyembunyikan menu bukan satu-satunya perlindungan.

## 1. Alur cepat: dari pendaftaran sampai siswa belajar
1. **Program & level** sudah tersedia (Admin → Program / Level). Tambahkan level baru bila perlu.
2. **Kelas**: Admin → Kelas → *Tambah kelas* (program, level, batch, kapasitas — default 5, tanggal, jadwal reguler, tutor).
3. **Jadwal**: Admin → Jadwal → buat pertemuan satu per satu atau *jadwal berulang mingguan*.
4. **Siswa**: Admin → Siswa → *Tambah siswa* (data diri, data orang tua/wali untuk anak) → di halaman detail siswa,
   tambahkan **pendaftaran** (program, level, kelas).
5. **Token**: dari detail siswa klik *Buat token*, atau Admin → Token Aktivasi → *Generate* (per siswa, per kelas, per batch,
   atau per program; opsional tanggal kedaluwarsa). Token **hanya tampil sekali** — salin atau unduh CSV saat itu juga.
6. **Bagikan token** ke siswa/orang tua (WhatsApp pribadi). Siswa membuka `/student/activate`, memasukkan token,
   lalu membuat password sendiri. Setelah aktif, siswa login di `/student/login` dengan **Student ID** (mis. `NWG-2026-0001`)
   atau email + password. Token tidak dapat dipakai ulang.
7. **Materi**: Admin → Course & Materi → *Tambah course* (program + level) → susun **modul** dan **lesson** (drag & drop) →
   di editor lesson tambahkan **resource**: PDF, dokumen, presentasi, gambar, audio, worksheet (upload), video
   (upload kecil atau URL YouTube/Vimeo/Drive), tautan eksternal, atau embed. Atur *Boleh diunduh* per resource.
8. **Publikasi**: lesson berstatus *Draft* tidak terlihat siswa. *Published* langsung tampil; *Terjadwal* tampil otomatis
   pada tanggal publish. Akses lesson bisa dibatasi ke kelas tertentu.
9. **Tugas**: Admin → Tugas → *Tambah tugas* (course/modul/lesson, instruksi, deadline, lampiran worksheet,
   jenis pengumpulan: file, gambar, teks, tautan). Periksa di Admin → Pengumpulan → beri nilai & feedback atau
   *Perlu revisi*. Siswa mendapat notifikasi.
10. **Kuis**: Admin → Kuis & Assessment → buat kuis → tambah soal (pilihan ganda, benar/salah, isian, jawaban singkat).
    Soal objektif dinilai otomatis; jawaban singkat dinilai manual di halaman *Attempts*.
11. **Progres**: Admin → Progres Siswa → pilih kelas/course untuk melihat persentase penyelesaian; klik siswa untuk detail.
12. **Nilai**: Admin → Nilai (gradebook) — otomatis terisi dari tugas & kuis; bisa menambah nilai manual.

## 2. Mengelola siswa
- Cari, filter (program/level/kelas/status/akun aktif), urutkan, dan **ekspor CSV**.
- Aksi di detail siswa: ubah data, kelola pendaftaran & kelas, aktifkan/nonaktifkan akun, reset password
  (password sementara tampil sekali), buat/cabut token, cabut akses, arsipkan.
- Tutor hanya melihat siswa di kelas yang diampunya.

## 3. Token aktivasi
- Format `NWG-XXXX-XXXX-XXXX-XXXX` (80-bit acak). Database hanya menyimpan *hash*; admin melihat 4 karakter terakhir.
- Status: *Aktif* (belum dipakai), *Sudah dipakai*, *Dicabut*, *Kedaluwarsa*.
- *Regenerate* hanya untuk token yang belum dipakai (token lama otomatis dicabut).
- Percobaan aktivasi dibatasi (rate limit) dan semua kejadian tercatat di Audit Log → Token.

## 4. Konten website
| Menu | Fungsi |
|---|---|
| Halaman Website | Edit section beranda/About/Kontak/dll: aktif/nonaktif, urutan, teks, gambar, tombol CTA. Juga menu navigasi |
| Learning Resources | Artikel edukasi publik (kategori, tag, SEO, draft/terjadwal/published) |
| Berita & Kegiatan | Berita, dokumentasi kelas, event, workshop, prestasi, pengumuman |
| Pengumuman | *Bar pengumuman website*, atau pengumuman untuk semua siswa / per program / per kelas |
| FAQ, Testimoni, Event, Galeri | Konten pendukung. Testimoni hanya tampil bila **izin publikasi** dicentang |
| Media Library | Upload, pratinjau, ganti file, ubah nama, publik/privat, hapus (dicegah bila masih dipakai) |
| Pesan Masuk | Pesan dari formulir kontak |
| Pengaturan | Nama, logo, kontak, WhatsApp, alamat, Google Maps, sosial media, SEO, footer, kapasitas kelas default |

File **privat** (materi pelajaran, tugas siswa) hanya dapat dibuka pengguna yang berhak melalui `/api/files/...`;
file **publik** (gambar website) melalui `/media/...`.

## 5. Pengguna & role (Super Admin)
Admin → Pengguna & Role: buat akun staf (password sementara tampil sekali, wajib diganti saat login pertama),
atur role, nonaktifkan, reset password, hubungkan akun tutor ke profil tutor. Matriks izin per role dapat diubah
(Super Admin selalu memiliki semua izin; Super Admin terakhir tidak dapat dihapus/diturunkan).

| Role | Ringkasan akses |
|---|---|
| Super Admin | Semua, termasuk pengguna, role, pengaturan, audit log |
| Administrator | Siswa, token, kelas, program, materi, tugas, nilai, konten website |
| Tutor | Kelas & siswa yang diampu, tugas, penilaian, kuis, progres (bisa diberi izin kelola materi) |
| Content Editor | Halaman, artikel, berita, pengumuman, galeri, media, pesan masuk |

## 6. Audit log
Login/logout, gagal login, pembuatan/aktivasi/pencabutan token, perubahan siswa, publikasi konten, upload,
perubahan nilai, perubahan role tercatat di Admin → Audit Log (Super Admin).
