import type { Metadata } from "next";
import { fetchCatalog } from "@/lib/providers";
import { listMedia, rowToItem } from "@/lib/db";
import { MediaRow, PosterGrid } from "@/components/media/MediaRow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Baca Komik Manhwa, Manhua & Manga Sub Indo",
  description: "Baca komik manhwa, manhua, dan manga bahasa Indonesia gratis tanpa login di DramaMu.",
  alternates: { canonical: "/komik" },
};

export default async function KomikPage() {
  const [manhwa, manhua, manga, latest, popular] = await Promise.all([
    fetchCatalog("komik", "/komik/get-recommended", { type: "manhwa" }),
    fetchCatalog("komik", "/komik/get-recommended", { type: "manhua" }),
    fetchCatalog("komik", "/komik/get-recommended", { type: "manga" }),
    fetchCatalog("komik", "/komik/get-latest", { type: "project" }),
    fetchCatalog("komik", "/komik/get-popular", { page: "1" }),
  ]);
  let all = [...manhwa, ...manhua, ...manga, ...latest, ...popular];
  const seen = new Set<string>();
  all = all.filter((i) => { const k = `${i.provider}:${i.id}`; if (seen.has(k)) return false; seen.add(k); return true; });
  if (!all.length) all = listMedia({ category: "komik", hidden: false, limit: 60 }).map(rowToItem);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Komik <span className="text-gradient">Sub Indo</span></h1>
      <p className="mt-2 text-zinc-400">Manhwa, manhua, dan manga terbaru — baca gratis tanpa login.</p>
      <div className="-mx-4 sm:-mx-6">
        <MediaRow title="Manhwa Rekomendasi" href="/komik" items={manhwa} />
        <MediaRow title="Manhua Rekomendasi" href="/komik" items={manhua} />
        <MediaRow title="Manga Rekomendasi" href="/komik" items={manga} />
      </div>
      <section aria-label="Semua komik" className="mt-10">
        <h2 className="text-lg font-bold">Semua Komik</h2>
        <div className="mt-4">{all.length ? <PosterGrid items={all} /> : <p className="rounded-2xl border border-white/10 bg-[#131316] p-8 text-center text-zinc-400">Komik belum tersedia. Coba lagi nanti.</p>}</div>
      </section>
    </main>
  );
}
