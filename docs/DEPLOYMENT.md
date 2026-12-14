# Deployment (Netlify)

Website lama adalah halaman statis. Platform baru membutuhkan **server-side** (login, database, file privat), jadi
deployment memakai runtime Next.js Netlify (Functions) + database PostgreSQL + Netlify Blobs untuk file.

## 1. Database PostgreSQL
Pilih salah satu:
- **Netlify DB** (Neon) — di dashboard Netlify: *Extensions → Netlify DB* / `npx netlify db init`. Variabel
  `NETLIFY_DATABASE_URL` otomatis tersedia (aplikasi membacanya bila `DATABASE_URL` kosong).
- **Neon / Supabase / PostgreSQL lain** — salin connection string (gunakan URL *pooled*) ke `DATABASE_URL`.

## 2. Environment variables (Site configuration → Environment variables)
| Nama | Nilai |
|---|---|
| `DATABASE_URL` | connection string (lewati bila memakai Netlify DB) |
| `APP_URL` | URL publik, mis. `https://nwglobalenglish.netlify.app` atau domain sendiri |
| `SESSION_SECRET` | acak ≥ 32 karakter |
| `TOKEN_PEPPER` | acak ≥ 32 karakter — **jangan diganti** setelah token dibagikan (token belum terpakai jadi tidak valid) |
| `STORAGE_DRIVER` | `netlify-blobs` (sudah di `netlify.toml`) |
| `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` | hanya untuk deploy pertama (membuat Super Admin); hapus `ADMIN_PASSWORD` setelahnya |

## 3. Build
`netlify.toml` menjalankan: `npm run db:migrate && npm run db:seed && npm run build`.
Migration & seed aman dijalankan berulang (idempotent; seed tidak menimpa konten yang sudah diedit di CMS).

## 4. Menghubungkan ke site lama
Hubungkan repository ini ke site Netlify yang sama (Site configuration → Build & deploy → Link repository).
Deploy baru akan menggantikan halaman statis lama. Konfigurasi lama tidak dihapus sebelum build baru sukses
(Netlify hanya mempublikasikan deploy yang berhasil, deploy lama tetap bisa di-*rollback*).

## 5. Batasan platform & rekomendasi
- **Ukuran upload**: Netlify Functions menerima request maksimal ±6 MB. File di atas itu (terutama video) sebaiknya
  diunggah ke YouTube (unlisted) / Vimeo / Google Drive dan ditambahkan sebagai resource *video URL*.
  Untuk upload besar langsung, ganti driver storage ke S3-compatible (Supabase Storage/R2) dengan presigned upload
  (antarmuka `StorageDriver` di `src/lib/storage/index.ts`).
- **Respons file** juga dibatasi ukuran function; PDF/audio umumnya aman (< 6 MB).
- Rate limit & sesi disimpan di database sehingga konsisten di semua instance serverless.

## 6. Backup
- Netlify DB/Neon/Supabase memiliki point-in-time restore — aktifkan di dashboard penyedia.
- Backup manual: `pg_dump "$DATABASE_URL" -Fc -f backup-$(date +%F).dump` (jadwalkan mingguan).
- File (Netlify Blobs): ekspor berkala dengan `netlify blobs:list nwg-media` / `blobs:get`, atau gunakan storage S3 dengan versioning.
- Simpan `TOKEN_PEPPER` & `SESSION_SECRET` di password manager lembaga.

## 7. Checklist go-live
- [ ] `APP_URL` benar (sitemap, canonical, Open Graph)
- [ ] Super Admin login & ganti password
- [ ] Isi Pengaturan: kontak, alamat, Google Maps embed, jam operasional, sosial media
- [ ] Cek harga & jadwal program (seed sengaja menulis "Hubungi kami")
- [ ] Hapus data demo bila pernah dibuat (`npm run db:demo:clean` terhadap DB produksi — hati-hati)
- [ ] Domain & HTTPS aktif
