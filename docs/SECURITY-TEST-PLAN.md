# Rencana Uji Keamanan

Status: ✅ = sudah dijalankan (lihat TESTING.md), ⏳ = belum dijalankan.

## Autentikasi & sesi
- ✅ Password di-hash scrypt dengan salt; kebijakan minimal 8 karakter huruf+angka.
- ✅ Sesi: cookie httpOnly, hanya SHA-256 token sesi yang disimpan di DB.
- ✅ Login siswa & admin terpisah; sesi siswa tidak bisa membuka admin.
- ✅ Reset password oleh admin menghapus semua sesi user & memaksa ganti password.
- ⏳ Rate limit login/aktivasi diuji dengan >N percobaan beruntun.

## Token aktivasi
- ✅ 80-bit entropi, format `NWG-XXXX-XXXX-XXXX-XXXX`, disimpan HMAC-SHA256 dengan `TOKEN_PEPPER`.
- ✅ Hanya bisa dipakai sekali; token lain milik siswa dinonaktifkan saat aktivasi (kode).
- ⏳ Token kedaluwarsa / dicabut ditolak (uji manual).

## Otorisasi (RBAC di server)
- ✅ Setiap halaman & server action memanggil `requireStaff/assertStaff(perm)`; menu hanya cerminan.
- ✅ Tutor hanya melihat siswa/kelas/tugas/quiz dari kelasnya (404 di luar scope).
- ✅ Siswa hanya melihat data miliknya; ID milik siswa lain → 404.
- ✅ Super Admin aktif terakhir tidak bisa diturunkan/dinonaktifkan.

## File
- ✅ File privat hanya lewat `/api/files/{id}` dengan cek hak akses; CSP sandbox, nosniff, no-store.
- ✅ Upload wajib login + Origin sama.
- ⏳ Uji MIME palsu (mis. HTML berekstensi .pdf) ditolak oleh validasi magic bytes.

## Input & konten
- ✅ Rich text disanitasi (tes unit); URL & embed hanya host yang diizinkan.
- ✅ Formulir kontak: honeypot + rate limit per IP.
- ✅ Testimoni tidak bisa dipublikasikan tanpa konfirmasi izin.
- ⏳ Pemindaian dependensi (`npm audit`) sebelum go-live.

## Produksi
- ⏳ `SESSION_SECRET` & `TOKEN_PEPPER` ≥ 32 karakter acak diset di Netlify (aplikasi menolak start tanpa itu di production).
- ⏳ HTTPS & cookie `__Host-` di domain produksi.
