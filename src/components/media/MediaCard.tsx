import Link from "next/link";
import { Play } from "lucide-react";
import type { MediaItem } from "@/lib/types";
import { coverUrl, detailHref } from "@/lib/utils";

export function MediaCard({ item }: { item: MediaItem }) {
  return (
    <Link href={detailHref(item.provider, item.slug)} className="group block rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e50914] transition-transform duration-300 hover:-translate-y-1">
      <div className="poster-shine relative aspect-[2/3] overflow-hidden rounded-xl bg-[#131316] ring-1 ring-white/[0.08] transition-all duration-300 group-hover:shadow-[0_28px_56px_-20px_rgba(0,0,0,0.9)] group-hover:ring-white/25">
        {item.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverUrl(item.cover)} alt={`Poster ${item.title}`} loading="lazy" decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.07]" />
        ) : (
          <div className="flex h-full items-center justify-center bg-[#17171b] p-3 text-center font-display text-base italic text-zinc-300">{item.title}</div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10 opacity-80" aria-hidden />
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-12 w-12 scale-75 items-center justify-center rounded-full bg-[#e50914] opacity-0 shadow-[0_14px_36px_-10px_rgba(229,9,20,0.95)] transition-all duration-300 group-hover:scale-100 group-hover:opacity-100">
            <Play className="ml-0.5 h-5 w-5 fill-white text-white" aria-hidden />
          </span>
        </div>
        <span className="absolute left-2 top-2 rounded-md bg-black/65 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-200 backdrop-blur-sm">
          {item.provider}
        </span>
        {item.episodeCount ? (
          <span className="absolute bottom-2 right-2 rounded-md bg-black/65 px-2 py-1 text-[10px] font-semibold text-zinc-100 backdrop-blur-sm">
            {item.episodeCount} episode
          </span>
        ) : null}
      </div>
      <h3 className="mt-2.5 line-clamp-2 text-[13.5px] font-semibold leading-snug text-zinc-100 transition-colors group-hover:text-white">{item.title}</h3>
      {item.tags[0] ? <p className="mt-1 truncate text-[11px] uppercase tracking-[0.14em] text-zinc-500">{item.tags.slice(0, 2).join("  ·  ")}</p> : null}
    </Link>
  );
}
