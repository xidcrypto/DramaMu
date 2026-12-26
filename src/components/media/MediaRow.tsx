import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { MediaItem } from "@/lib/types";
import { MediaCard } from "./MediaCard";

export function MediaRow({ title, href, items }: { title: string; href: string; items: MediaItem[] }) {
  if (!items.length) return null;
  return (
    <section aria-label={title} className="mt-8">
      <div className="mb-3 flex items-center justify-between px-4 sm:px-6 max-w-7xl mx-auto w-full">
        <h2 className="font-display text-[22px] font-semibold tracking-tight sm:text-2xl">{title}</h2>
        <Link href={href} className="group flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400 transition hover:text-white">
          Lihat semua <ChevronRight className="h-3.5 w-3.5 text-[#e50914] transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>
      <ol className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-w-7xl mx-auto">
        {items.map((item) => (
          <li key={`${item.provider}:${item.id}`} className="w-32 shrink-0 snap-start sm:w-40">
            <MediaCard item={item} />
          </li>
        ))}
      </ol>
    </section>
  );
}
export function SkeletonCard() {
  return (
    <div aria-hidden className="animate-pulse">
      <div className="shimmer aspect-[2/3] rounded-xl" />
      <div className="mt-2 h-4 rounded bg-white/10" />
      <div className="mt-1 h-3 w-2/3 rounded bg-white/10" />
    </div>
  );
}
export function PosterGrid({ items }: { items: MediaItem[] }) {
  return (
    <ol className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
      {items.map((item) => <li key={`${item.provider}:${item.id}`}><MediaCard item={item} /></li>)}
    </ol>
  );
}
