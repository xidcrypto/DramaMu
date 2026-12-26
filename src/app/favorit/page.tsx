import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Heart } from "lucide-react";
import { getDb } from "@/lib/db";
import { rowToItem } from "@/lib/db";
import { PosterGrid } from "@/components/media/MediaRow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Favorit Saya", robots: { index: false, follow: false } };

export default async function FavoritPage() {
  const visitor = (await cookies()).get("visitor_id")?.value;
  const rows = visitor ? getDb().prepare(`
    SELECT m.* FROM favorites f JOIN media m ON m.key=f.media_key WHERE f.visitor_id=? AND m.hidden=0 ORDER BY f.created_at DESC`)
    .all(visitor) as Parameters<typeof rowToItem>[0][] : [];
  const items = rows.map(rowToItem);
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold"><Heart className="fill-[#e50914] text-[#e50914]" aria-hidden /> Favorit Saya</h1>
      <p className="mt-2 text-zinc-400">Tersimpan di perangkat ini (cookie). Tidak perlu login.</p>
      <div className="mt-6">{items.length ? <PosterGrid items={items} /> : <p className="rounded-2xl border border-white/10 bg-[#131316] p-8 text-center text-zinc-400">Belum ada favorit. Tekan “Favoritkan” pada halaman detail judul untuk menyimpannya di sini.</p>}</div>
    </main>
  );
}
