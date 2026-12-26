import type { Metadata } from "next";
import Link from "next/link";
import { fetchCatalog } from "@/lib/providers";
import { listMedia, rowToItem } from "@/lib/db";
import { MediaRow, PosterGrid } from "@/components/media/MediaRow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Nonton Anime Sub Indo Gratis — Terbaru & Movie",
  description: "Streaming anime sub Indo terbaru, rekomendasi, dan movie gratis tanpa login di DramaMu.",
  alternates: { canonical: "/anime" },
};

export default async function AnimePage() {
  const [latest, rec, movies, goodA, melA] = await Promise.all([
    fetchCatalog("anime", "/anime/get-latest", {}),
    fetchCatalog("anime", "/anime/get-recommended", { page: "1" }),
    fetchCatalog("anime", "/anime/get-movie", {}),
    fetchCatalog("goodshort", "/goodshort/anime", { page: "1" }),
    fetchCatalog("melolo", "/melolo/anime", { offset: "1" }),
  ]);
  let all = [...latest, ...rec, ...movies, ...goodA, ...melA];
  const seen = new Set<string>();
  all = all.filter((i) => { const k = `${i.provider}:${i.id}`; if (seen.has(k)) return false; seen.add(k); return true; });
  if (!all.length) all = listMedia({ category: "anime", hidden: false, limit: 60 }).map(rowToItem);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Anime <span className="text-gradient">Sub Indo</span></h1>
          <p className="mt-2 text-zinc-400">Anime terbaru, rekomendasi, dan movie — gratis tanpa login.</p>
        </div>
        <Link href="/search" className="rounded-full bg-white/10 px-4 py-2 text-sm font-medium hover:bg-white/15">Cari anime</Link>
      </div>
      <div className="-mx-4 sm:-mx-6">
        <MediaRow title="Terbaru" href="/anime" items={latest} />
        <MediaRow title="Rekomendasi" href="/anime" items={rec} />
        <MediaRow title="Movie" href="/anime" items={movies} />
      </div>
      <section aria-label="Semua anime" className="mt-10">
        <h2 className="text-lg font-bold">Semua Anime</h2>
        <div className="mt-4">{all.length ? <PosterGrid items={all} /> : <p className="rounded-2xl border border-white/10 bg-[#131316] p-8 text-center text-zinc-400">Anime belum tersedia. Coba lagi nanti.</p>}</div>
      </section>
    </main>
  );
}
