import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-6xl font-extrabold text-[#e50914]">404</p>
      <h1 className="mt-4 text-2xl font-bold">Halaman tidak ditemukan</h1>
      <p className="mt-3 text-zinc-400">Judul atau halaman yang kamu cari tidak tersedia.</p>
      <Link href="/" className="mt-6 inline-block rounded-full bg-[#e50914] px-6 py-3 font-semibold">Kembali ke Beranda</Link>
    </main>
  );
}
