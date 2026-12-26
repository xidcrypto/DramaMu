"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Play, Search } from "lucide-react";

const NAV = [
  { href: "/", label: "Beranda" },
  { href: "/drama/for-you", label: "Drama" },
  { href: "/anime", label: "Anime" },
  { href: "/komik", label: "Komik" },
  { href: "/favorit", label: "Favorit" },
  { href: "/riwayat", label: "Riwayat" },
];

export function Header() {
  const path = usePathname();
  if (path?.startsWith("/jhody") || path?.startsWith("/admin") || path?.startsWith("/watch/")) return null;
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0a0a0c]/85 backdrop-blur-xl pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center gap-8 px-5 sm:px-8 lg:px-12">
        <Link href="/" className="group flex items-center gap-3" aria-label="DramaMu beranda">
          <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#e50914] transition-transform duration-300 group-hover:-rotate-6">
            <Play className="ml-0.5 h-4 w-4 fill-white text-white" aria-hidden />
          </span>
          <span className="leading-none">
            <span className="block text-[15px] font-extrabold tracking-[0.28em]">DRAMA<span className="text-[#e50914]">MU</span></span>
            <span className="mt-1 block text-[8.5px] font-semibold tracking-[0.42em] text-zinc-500">STREAMING</span>
          </span>
        </Link>

        <nav className="ml-2 hidden items-center gap-9 lg:flex" aria-label="Navigasi utama">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="nav-link text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-400 transition-colors hover:text-white">
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2.5">
          <form action="/search" role="search" className="relative hidden sm:block">
            <label htmlFor="hdr-q" className="sr-only">Cari judul</label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden />
            <input id="hdr-q" name="q" placeholder="Cari judul…"
              className="h-10 w-40 rounded-full border border-white/10 bg-white/[0.04] pl-10 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none transition-all duration-300 focus:w-60 focus:border-white/25 focus:bg-white/[0.07] xl:w-52" />
          </form>
          <Link href="/search" aria-label="Cari judul" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-zinc-300 transition hover:border-white/25 hover:text-white sm:hidden">
            <Search className="h-[18px] w-[18px]" aria-hidden />
          </Link>
        </div>
      </div>
    </header>
  );
}
