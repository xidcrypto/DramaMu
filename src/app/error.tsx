"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">Terjadi kesalahan</h1>
      <p className="mt-3 text-zinc-400">Maaf, halaman ini gagal dimuat. Coba lagi sebentar, atau kembali ke beranda.</p>
      <div className="mt-6 flex justify-center gap-2">
        <button onClick={reset} className="rounded-full bg-[#e50914] px-5 py-2.5 font-semibold">Coba Lagi</button>
        <Link href="/" className="rounded-full bg-white/10 px-5 py-2.5 font-semibold">Beranda</Link>
      </div>
    </main>
  );
}
