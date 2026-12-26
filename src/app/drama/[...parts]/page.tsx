import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchCatalog } from "@/lib/providers";
import { getDb, listMedia, rowToItem } from "@/lib/db";
import { PosterGrid } from "@/components/media/MediaRow";
import { DetailView } from "@/components/detail/DetailView";
import { resolveDetail, detailMetadata } from "@/lib/resolve-detail";
import { getVisitorId } from "@/lib/visitor";
import type { Provider } from "@/lib/types";

// Unified route: /drama/<category> (1 segment) and /drama/<provider>/<slug> (2 segments).
// Next.js forbids different slug names ([category] vs [provider]) at the same level.

export const dynamic = "force-dynamic";

const CATEGORIES: Record<string, { label: string; desc: string }> = {
  "for-you": { label: "Untukmu", desc: "Rekomendasi drama pendek untukmu hari ini." },
  trending: { label: "Trending", desc: "Drama pendek yang sedang trending." },
  latest: { label: "Terbaru", desc: "Episode drama terbaru yang baru dirilis." },
  populer: { label: "Populer", desc: "Drama paling populer saat ini." },
  shortmax: { label: "ShortMax", desc: "Semua drama dari ShortMax." },
  eksklusif: { label: "Eksklusif", desc: "Drama eksklusif pilihan." },
  rank: { label: "Ranking", desc: "Peringkat drama berdasarkan popularitas." },
};

function sourcesFor(cat: string): { provider: Provider; path: string; params: Record<string, string> }[] {
  switch (cat) {
    case "trending": return [
      { provider: "dramabox", path: "/dramabox/trending", params: {} },
      { provider: "pinedrama", path: "/pinedrama/trending", params: {} },
      { provider: "goodshort", path: "/goodshort/trending", params: {} },
      { provider: "melolo", path: "/melolo/trending", params: {} },
    ];
    case "latest": return [
      { provider: "dramabox", path: "/dramabox/get-latest", params: {} },
      { provider: "goodshort", path: "/goodshort/latest", params: {} },
      { provider: "melolo", path: "/melolo/get-latest", params: {} },
      { provider: "mydrama", path: "/mydrama/latest", params: {} },
      { provider: "shortmax", path: "/shortmax/latest", params: {} },
      { provider: "flickreels", path: "/flickreels/latest", params: {} },
    ];
    case "populer": return [
      { provider: "mydrama", path: "/mydrama/populer", params: {} },
      { provider: "dramabox", path: "/dramabox/get-latest", params: {} },
    ];
    case "eksklusif": return [{ provider: "mydrama", path: "/mydrama/eksklusif", params: {} }];
    case "rank": return [{ provider: "mydrama", path: "/mydrama/rank", params: {} }];
    case "shortmax": return [{ provider: "shortmax", path: "/shortmax/rekomendasi", params: {} }];
    default: return [
      { provider: "pinedrama", path: "/pinedrama/foryou", params: {} },
      { provider: "dramabox", path: "/dramabox/foryou", params: { page: "1" } },
      { provider: "shortmax", path: "/shortmax/foryou", params: { page: "1" } },
      { provider: "melolo", path: "/melolo/foryou", params: { offset: "1" } },
      { provider: "netshort", path: "/netshort/foryou", params: { page: "1" } },
      { provider: "flickreels", path: "/flickreels/foryou", params: { page: "1" } },
    ];
  }
}

export async function generateMetadata({ params }: { params: Promise<{ parts: string[] }> }): Promise<Metadata> {
  const { parts } = await params;
  if (parts.length === 2) {
    const d = await resolveDetail(parts[0], parts[1]);
    return d ? detailMetadata(d) : { title: "Judul tidak ditemukan" };
  }
  const c = CATEGORIES[parts[0]];
  if (!c) return { title: "Kategori tidak ditemukan" };
  const title = `Drama ${c.label} Sub Indo — Nonton Gratis`;
  return { title, description: `${c.desc} Nonton gratis tanpa login di DramaMu.`, alternates: { canonical: `/drama/${parts[0]}` }, openGraph: { title, description: c.desc, type: "website" } };
}

export default async function DramaCatchAllPage({ params }: { params: Promise<{ parts: string[] }> }) {
  const { parts } = await params;

  if (parts.length === 2) {
    const [provider, slug] = parts;
    const detail = await resolveDetail(provider, slug);
    if (!detail) notFound();
    let resume: number | undefined;
    try {
      const visitor = await getVisitorId();
      const row = getDb().prepare("SELECT episode FROM watch_history WHERE visitor_id=? AND media_key=? ORDER BY updated_at DESC LIMIT 1")
        .get(visitor, `${detail.provider}:${detail.id}`) as { episode: number } | undefined;
      resume = row?.episode;
    } catch {}
    return <DetailView detail={detail} resumeEpisode={resume} />;
  }

  if (parts.length !== 1) notFound();
  const category = parts[0];
  const meta = CATEGORIES[category] ?? { label: category, desc: "Katalog drama pendek sub Indo gratis tanpa login." };
  const settled = await Promise.allSettled(sourcesFor(category).map((s) => fetchCatalog(s.provider, s.path, s.params)));
  let items = settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const seen = new Set<string>();
  items = items.filter((i) => { const k = `${i.provider}:${i.id}`; if (seen.has(k)) return false; seen.add(k); return true; });
  if (!items.length) items = listMedia({ category: "drama", hidden: false, limit: 60 }).map(rowToItem);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <nav aria-label="Filter kategori" className="mb-5 flex flex-wrap gap-2">
        {Object.entries(CATEGORIES).map(([key, c]) => (
          <Link key={key} href={`/drama/${key}`} aria-current={key === category ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-medium ${key === category ? "btn-primary text-white" : "bg-white/5 hover:bg-white/10"}`}>{c.label}</Link>
        ))}
      </nav>
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Drama <span className="text-gradient">{meta.label}</span></h1>
      <p className="mt-2 text-zinc-400">{meta.desc}</p>
      <div className="mt-6">
        {items.length ? <PosterGrid items={items} /> : <p className="rounded-2xl border border-white/10 bg-[#131316] p-8 text-center text-zinc-400">Belum ada judul untuk kategori ini. Coba lagi nanti.</p>}
      </div>
    </main>
  );
}
