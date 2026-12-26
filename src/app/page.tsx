import Link from "next/link";
import { Info, Play, SearchX } from "lucide-react";
import { getHomeSections, getFeatured } from "@/lib/data";
import { getVisitorId } from "@/lib/visitor";
import { getDb } from "@/lib/db";
import { LATEST_HISTORY_SQL } from "@/lib/history-query";
import { MediaRow } from "@/components/media/MediaRow";
import { JsonLd } from "@/components/seo/JsonLd";
import { coverUrl, watchHref } from "@/lib/utils";
import type { MediaItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [sections, featuredCached] = await Promise.all([getHomeSections(), Promise.resolve(getFeatured())]);
  let continueItems: { title: string; cover: string; slug: string; provider: string; episode: number }[] = [];
  try {
    const visitor = await getVisitorId();
    continueItems = getDb().prepare(LATEST_HISTORY_SQL).all(visitor, 12) as typeof continueItems;
  } catch {}

  const hero: MediaItem | undefined = featuredCached[0] ?? sections[0]?.items[0];
  return (
    <main>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", name: "DramaMu", url: process.env.NEXT_PUBLIC_SITE_URL || "https://sure-wave.boxd.sh",
        potentialAction: { "@type": "SearchAction", target: "/search?q={query}", "query-input": "required name=query" } }} />
      <h1 className="sr-only">DramaMu — Nonton drama pendek, anime, dan komik sub Indo</h1>

      {hero && (
        <section aria-label="Judul unggulan" className="relative overflow-hidden border-b border-white/[0.06]">
          {hero.cover && /* eslint-disable-next-line @next/next/no-img-element */ <img src={coverUrl(hero.cover)} alt="" aria-hidden className="anim-kenburns absolute inset-0 h-full w-full object-cover opacity-50" />}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/45 to-[#0a0a0c]/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0c]/95 via-[#0a0a0c]/50 to-transparent" />
          <div className="relative mx-auto flex min-h-[540px] max-w-[1440px] flex-col justify-end px-5 py-14 sm:px-8 sm:py-20 lg:px-12">
            <div className="anim-fade-up max-w-3xl">
              <p className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-300">
                <span className="h-px w-10 bg-[#e50914]" aria-hidden />
                Pilihan Editor · {hero.provider}{hero.episodeCount ? ` · ${hero.episodeCount} Episode` : ""}
              </p>
              <h2 className="font-display mt-5 text-[42px] font-semibold leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-7xl">
                {hero.title}
              </h2>
              <p className="mt-5 line-clamp-3 max-w-xl text-[15px] leading-relaxed text-zinc-300 sm:text-base">{hero.description}</p>
              {(hero.tags.length > 0) && (
                <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">{hero.tags.slice(0, 4).join("   ·   ")}</p>
              )}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href={watchHref(hero.provider, hero.slug, 1)} className="btn-primary inline-flex h-12 items-center gap-2.5 rounded-full px-7 text-sm font-bold tracking-wide text-white">
                  <Play className="h-4.5 w-4.5 fill-white" aria-hidden /> Putar Episode 1
                </Link>
                <Link href={`/drama/${hero.provider}/${hero.slug}`} className="inline-flex h-12 items-center gap-2 rounded-full border border-white/25 bg-white/[0.06] px-6 text-sm font-semibold text-white backdrop-blur transition hover:border-white/50 hover:bg-white/10">
                  <Info className="h-4 w-4" aria-hidden /> Sinopsis & Episode
                </Link>
              </div>
              <p className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">
                <span>{sections.reduce((a, s) => a + s.items.length, 0)}+ judul</span><span aria-hidden className="text-zinc-700">/</span>
                <span>12 provider</span><span aria-hidden className="text-zinc-700">/</span>
                <span>Tanpa login</span><span aria-hidden className="text-zinc-700">/</span>
                <span>Sub Indonesia</span>
              </p>
            </div>
          </div>
        </section>
      )}

      {!!continueItems.length && (
        <section aria-label="Lanjut nonton" className="mt-2">
          <h2 className="mx-auto w-full max-w-7xl px-4 pt-6 text-lg font-bold sm:px-6 sm:text-xl">Lanjut Nonton</h2>
          <ol className="mx-auto flex max-w-7xl snap-x gap-3 overflow-x-auto px-4 pb-2 pt-3 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {continueItems.map((c, i) => (
              <li key={i} className="w-32 shrink-0 snap-start sm:w-40">
                <Link href={watchHref(c.provider, c.slug, c.episode)} className="group block">
                  <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-[#131316]">
                    {c.cover && /* eslint-disable-next-line @next/next/no-img-element */ <img src={coverUrl(c.cover)} alt={`Poster ${c.title}`} loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition" />}
                    <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2 py-0.5 text-[11px]">Ep {c.episode}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm font-medium">{c.title}</p>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {sections.length ? sections.map((s) => <MediaRow key={s.title} title={s.title} href={s.href} items={s.items} />) : (
        <section className="mx-auto max-w-xl px-4 py-20 text-center">
          <SearchX className="mx-auto h-12 w-12 text-zinc-500" aria-hidden />
          <h2 className="mt-4 text-xl font-bold">Katalog sedang tidak dapat dimuat</h2>
          <p className="mt-2 text-zinc-400">Server sumber mungkin menolak akses dari server ini atau sedang sibuk. Coba muat ulang sebentar lagi. Pengelola situs dapat memeriksa koneksi dari panel kontrol.</p>
        </section>
      )}
      <div className="h-6" />
    </main>
  );
}
