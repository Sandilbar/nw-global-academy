# Catatan Konten Awal (Seed)

Seluruh konten di bawah dapat diubah dari Admin CMS. Seed **tidak** menimpa konten yang sudah diedit.

## Diambil dari website lama (nwglobalenglish.netlify.app)
- Identitas, WhatsApp **+62 821-6016-003**, alamat **Jl. Tambang C, Lorong 4, Wonorejo Timur, Mangkutana**.
- Keunggulan: small class maks. 5 siswa, tutor lulusan Eropa dengan beasiswa, wawasan global, sertifikat.
- 4 program (Kindergarten, Elementary, Teens, TOEFL & IELTS) + tagline, deskripsi, durasi 2 bulan / 16 pertemuan
  (2× seminggu), fasilitas (course book, worksheet, buku vocabulary/conversation, ID card, evaluasi, sertifikat).
- Tutor: **Miss Dwi Nining Lestari** (Master's, Jagiellonian University, Polandia; Polish Government Scholarship;
  IELTS 7.0; TOEFL 610) dan **Mr. Hasan Abdul Wafi** (Master's, University of Innsbruck, Austria; LPDP Awardee; IELTS 6.5),
  beserta tautan Instagram. Sertifikasi ditandai *verified* karena dipublikasikan lembaga di website resmi lama —
  mohon dicek ulang di menu Tutor.
- 10 FAQ (diparafrasekan) + 1 FAQ baru tentang Student Portal.
- Gambar: logo, foto hero (kedua tutor), foto program, foto tutor — diekstrak dari file website lama ke `public/images/`.

## Sengaja TIDAK diisi / dibuat netral
| Data | Alasan | Yang perlu dilakukan |
|---|---|---|
| Harga program | Harga lama (Rp750.000 / Rp850.000 / Rp950.000 per level; Rp2 juta TOEFL/IELTS) belum tentu berlaku | Isi di Admin → Program → "Label harga" |
| Jadwal & batch | Info "First Batch" lama sudah tidak relevan | Buat kelas & jadwal di Admin |
| Statistik ("5.0/5 rating", "#1 di Mangkutana") | Tidak dapat diverifikasi | Tidak ditampilkan |
| Testimoni | Tidak ada testimoni dengan izin publikasi | Tambah di Admin → Testimoni (wajib centang persetujuan) |
| Berita/kegiatan | Tidak ada sumber | Tulis di Admin → Berita & Kegiatan |
| Email, jam operasional, Google Maps, Instagram lembaga | Tidak ada di website lama | Isi di Admin → Pengaturan |
| Siswa, token, nilai | Data operasional — tidak boleh fiktif | Dibuat admin; data demo terpisah via `npm run db:seed:demo` |

## Konten draf yang perlu ditinjau
- Visi, misi, filosofi pembelajaran, profil lembaga, metode pembelajaran (halaman About) — ditulis sebagai draf awal.
- 3 artikel Learning Resources (vocabulary, grammar, IELTS speaking) — konten edukatif umum oleh "Tim NW Global English".
- Level awal: "Level 1" untuk Kindergarten/Elementary/Teens; "TOEFL Preparation" & "IELTS Preparation" — tambahkan level lain sesuai kurikulum.
