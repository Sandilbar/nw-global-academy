import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
      <div>
        <p className="font-display text-8xl font-extrabold text-navy-900">404</p>
        <h1 className="mt-4 font-display text-2xl font-bold text-navy-900">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-muted">Halaman yang Anda cari tidak tersedia atau Anda tidak memiliki akses.</p>
        <Link href="/" className="mt-8 inline-flex h-12 items-center rounded-full bg-navy-900 px-6 font-semibold text-white">Kembali ke beranda</Link>
      </div>
    </main>
  );
}
