import type { Metadata } from "next";
import { Search } from "lucide-react";
import { searchAll } from "@/lib/providers";
import { logSearch } from "@/lib/data";
import { listMedia, rowToItem } from "@/lib/db";
import { PosterGrid } from "@/components/media/MediaRow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cari Drama, Anime & Komik", robots: { index: false, follow: true } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const query = q.trim();
  let items = query ? await searchAll(query) : [];
  if (query) logSearch(query);
  if (query && !items.length) {
    items = listMedia({ q: query, hidden: false, limit: 60 }).map(rowToItem);
  }
  const providers = [...new Set(items.map((i) => i.provider))].sort();

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold">Pencarian</h1>
      <form action="/search" role="search" className="relative mt-4 max-w-xl">
        <label htmlFor="search-q" className="sr-only">Kata kunci</label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" aria-hidden />
        <input id="search-q" name="q" defaultValue={query} placeholder="Ketik judul drama, anime, atau komik…" autoFocus
          className="h-12 w-full rounded-full border border-white/10 bg-white/5 pl-11 pr-24 outline-none focus:border-[#e50914]" />
        <button className="absolute right-1.5 top-1/2 h-9 -translate-y-1/2 rounded-full bg-[#e50914] px-4 font-semibold">Cari</button>
      </form>
      {query ? (
        <>
          <p className="mt-5 text-zinc-400">{items.length} hasil untuk “<span className="text-white">{query}</span>”{providers.length ? ` dari ${providers.join(", ")}` : ""}</p>
          <div className="mt-5">{items.length ? <PosterGrid items={items} /> : <p className="rounded-2xl border border-white/10 bg-[#131316] p-8 text-center text-zinc-400">Tidak ada hasil. Coba kata kunci lain.</p>}</div>
        </>
      ) : (
        <p className="mt-8 text-zinc-400">Masukkan judul untuk mencari di semua provider: drama pendek, anime, dan komik.</p>
      )}
    </main>
  );
}
