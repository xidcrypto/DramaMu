import Link from "next/link";
import { Play, RotateCcw } from "lucide-react";
import type { DramaDetail } from "@/lib/types";
import { coverUrl, watchHref } from "@/lib/utils";
import { FavoriteButton } from "@/components/media/FavoriteButton";
import { JsonLd } from "@/components/seo/JsonLd";

export function DetailView({ detail, resumeEpisode }: { detail: DramaDetail; resumeEpisode?: number }) {
  const mediaKey = `${detail.provider}:${detail.id}`;
  const first = detail.episodes[0]?.number ?? 1;
  const start = resumeEpisode && resumeEpisode > 1 ? resumeEpisode : first;
  const breadcrumb = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Beranda", item: "/" },
      { "@type": "ListItem", position: 2, name: detail.provider, item: detail.category === "anime" ? "/anime" : detail.category === "komik" ? "/komik" : "/drama/for-you" },
      { "@type": "ListItem", position: 3, name: detail.title },
    ],
  };
  return (
    <main className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {detail.cover && (
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[460px] overflow-hidden" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={coverUrl(detail.cover)} alt="" className="anim-kenburns h-full w-full scale-110 object-cover opacity-30 blur-2xl" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0c]/40 via-[#0a0a0c]/70 to-[#0a0a0c]" />
        </div>
      )}
      <div className="relative">
      <JsonLd data={breadcrumb} />
      <JsonLd data={{
        "@context": "https://schema.org", "@type": detail.category === "komik" ? "Book" : "TVSeries",
        name: detail.title, description: detail.description, image: detail.cover,
        numberOfEpisodes: detail.episodeCount,
      }} />
      <nav aria-label="Breadcrumb" className="text-sm text-zinc-400">
        <ol className="flex flex-wrap gap-1">
          <li><Link href="/" className="hover:text-white">Beranda</Link> <span aria-hidden>/</span></li>
          <li className="capitalize text-zinc-200" aria-current="page">{detail.title}</li>
        </ol>
      </nav>
      <article className="mt-6 grid gap-6 sm:grid-cols-[240px_1fr]">
        <div className="relative mx-auto aspect-[2/3] w-44 overflow-hidden rounded-2xl bg-[#131316] sm:w-full">
          {detail.cover && /* eslint-disable-next-line @next/next/no-img-element */ <img src={coverUrl(detail.cover)} alt={`Poster ${detail.title}`} className="h-full w-full object-cover" />}
        </div>
        <div>
          <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-5xl">{detail.title}</h1>
          <p className="mt-2 text-sm capitalize text-zinc-400">{detail.provider} • {detail.category}{detail.episodeCount ? ` • ${detail.episodeCount} episode` : ""}</p>
          {detail.tags.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Genre">
              {detail.tags.map((t) => <li key={t} className="rounded-full bg-white/10 px-3 py-1 text-xs">{t}</li>)}
            </ul>
          )}
          <p className="mt-4 leading-relaxed text-zinc-300">{detail.description || "Sinopsis belum tersedia untuk judul ini."}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {detail.category === "komik" ? (
              <Link href={`/komik/${detail.slug}/${detail.episodes[0] ? encodeURIComponent(detail.episodes[0].id || String(detail.episodes[0].number)) : 1}`} className="btn-primary flex min-h-11 items-center gap-2 rounded-full px-5 font-bold text-white"><Play className="h-5 w-5" aria-hidden /> Baca Sekarang</Link>
            ) : (
              <>
                <Link href={watchHref(detail.provider, detail.slug, first)} className="btn-primary flex min-h-11 items-center gap-2 rounded-full px-5 font-bold text-white"><Play className="h-5 w-5" aria-hidden /> Mulai Nonton</Link>
                {start !== first && <Link href={watchHref(detail.provider, detail.slug, start)} className="flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-5 font-semibold"><RotateCcw className="h-4 w-4" aria-hidden /> Lanjutkan Ep {start}</Link>}
              </>
            )}
            <FavoriteButton mediaKey={mediaKey} title={detail.title} />
          </div>
          {detail.streamRequiresKey && detail.category !== "komik" && (
            <p className="mt-3 text-xs text-zinc-500">Streaming judul ini memerlukan API key di server. Bila video tidak termuat, admin dapat memasangnya di halaman admin.</p>
          )}
        </div>
      </article>

      <section aria-label={detail.category === "komik" ? "Daftar chapter" : "Daftar episode"} className="mt-10">
        <h2 className="text-lg font-bold">{detail.category === "komik" ? "Daftar Chapter" : "Daftar Episode"}</h2>
        {detail.episodes.length ? (
          <ol className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-8">
            {detail.episodes.map((ep) => (
              <li key={ep.number}>
                {detail.category === "komik" ? (
                  <Link href={`/komik/${detail.slug}/${encodeURIComponent(ep.id || String(ep.number))}`} className="flex min-h-11 items-center justify-center rounded-xl bg-white/5 px-2 font-semibold hover:bg-[#e50914]">{ep.number}</Link>
                ) : (
                  <Link href={watchHref(detail.provider, detail.slug, ep.number)} aria-label={`Tonton episode ${ep.number}`} className={`flex min-h-11 items-center justify-center rounded-xl px-2 font-semibold transition hover:scale-105 hover:bg-[#e50914] hover:shadow-[0_10px_28px_-8px_rgba(255,77,109,0.7)] ${ep.number === start ? "btn-primary text-white" : "bg-white/5 ring-1 ring-white/10"}`}>{ep.number}</Link>
                )}
              </li>
            ))}
          </ol>
        ) : <p className="mt-3 text-zinc-400">Episode belum tersedia dari sumber.</p>}
      </section>
      </div>
    </main>
  );
}
