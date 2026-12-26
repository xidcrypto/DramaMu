"use client";
import { useEffect } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, List } from "lucide-react";

export function Reader({ title, chapterLabel, images, prev, next }: {
  title: string; chapterLabel: string; images: string[];
  prev?: { href: string; label: string } | null; next?: { href: string; label: string } | null;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" && next) location.href = next.href;
      if (e.key === "ArrowLeft" && prev) location.href = prev.href;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-zinc-400">{chapterLabel}</p>
      <nav aria-label="Navigasi chapter" className="mt-4 flex flex-wrap items-center gap-2">
        {prev ? <Link className="flex items-center gap-1 rounded-full bg-white/10 px-4 py-2 text-sm" href={prev.href}><ChevronLeft className="h-4 w-4" aria-hidden />{prev.label}</Link> : <span className="rounded-full bg-white/5 px-4 py-2 text-sm text-zinc-600">Chapter pertama</span>}
        <Link className="flex items-center gap-1 rounded-full bg-white/10 px-4 py-2 text-sm" href={location.pathname.replace(/\/\d+$/, "")}><List className="h-4 w-4" aria-hidden /> Daftar</Link>
        {next ? <Link className="flex items-center gap-1 rounded-full bg-[#e50914] px-4 py-2 text-sm font-semibold" href={next.href}>{next.label}<ChevronRight className="h-4 w-4" aria-hidden /></Link> : <span className="rounded-full bg-white/5 px-4 py-2 text-sm text-zinc-600">Chapter terakhir</span>}
      </nav>
      <div className="mt-6 space-y-0">
        {images.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={src.startsWith("http") ? `/api/image?url=${encodeURIComponent(src)}` : src} alt={`Halaman ${i + 1} ${chapterLabel}`} loading={i < 3 ? "eager" : "lazy"} className="w-full" />
        ))}
      </div>
      <nav aria-label="Navigasi chapter bawah" className="mt-6 flex flex-wrap items-center gap-2">
        {prev && <Link className="rounded-full bg-white/10 px-4 py-2 text-sm" href={prev.href}>← {prev.label}</Link>}
        {next && <Link className="rounded-full bg-[#e50914] px-4 py-2 text-sm font-semibold" href={next.href}>{next.label} →</Link>}
      </nav>
    </main>
  );
}
