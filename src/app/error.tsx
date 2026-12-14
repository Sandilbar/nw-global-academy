"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-[60dvh] place-items-center px-6 text-center">
      <div>
        <h1 className="font-display text-2xl font-bold text-navy-900">Terjadi kesalahan</h1>
        <p className="mt-2 text-muted">Maaf, halaman gagal dimuat. Silakan coba lagi.</p>
        <button onClick={reset} className="mt-6 inline-flex h-11 items-center rounded-full bg-navy-900 px-6 font-semibold text-white">Coba lagi</button>
      </div>
    </main>
  );
}
