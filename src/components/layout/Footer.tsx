"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Footer() {
  const path = usePathname();
  if (path?.startsWith("/jhody") || path?.startsWith("/admin") || path?.startsWith("/watch")) return null;
  return (
    <footer className="mt-20 hidden border-t border-white/[0.07] md:block">
      <div className="mx-auto flex max-w-[1440px] items-start justify-between gap-10 px-8 py-12 lg:px-12">
        <div>
          <p className="text-sm font-extrabold tracking-[0.28em]">DRAMA<span className="text-[#e50914]">MU</span></p>
          <p className="font-display mt-3 max-w-sm text-[15px] italic leading-relaxed text-zinc-400">
            Drama pendek, anime, dan komik pilihan — dibaca dan ditonton dengan tenang, kapan saja.
          </p>
        </div>
        <nav aria-label="Tautan footer" className="flex gap-16 text-sm">
          <div className="space-y-3">
            <p className="text-[11px] font-bold tracking-[0.24em] text-zinc-500">JELAJAHI</p>
            <Link className="block text-zinc-400 transition hover:text-white" href="/drama/for-you">Drama</Link>
            <Link className="block text-zinc-400 transition hover:text-white" href="/anime">Anime</Link>
            <Link className="block text-zinc-400 transition hover:text-white" href="/komik">Komik</Link>
          </div>
          <div className="space-y-3">
            <p className="text-[11px] font-bold tracking-[0.24em] text-zinc-500">AKUN</p>
            <Link className="block text-zinc-400 transition hover:text-white" href="/favorit">Favorit</Link>
            <Link className="block text-zinc-400 transition hover:text-white" href="/riwayat">Riwayat</Link>
          </div>
        </nav>
      </div>
      <div className="border-t border-white/[0.06]">
        <p className="mx-auto max-w-[1440px] px-8 py-5 text-xs text-zinc-600 lg:px-12">
          DramaMu untuk penggunaan pribadi dan edukasi. Seluruh konten adalah milik pemilik hak cipta masing-masing.
        </p>
      </div>
    </footer>
  );
}
