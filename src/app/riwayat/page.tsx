import type { Metadata } from "next";
import Link from "next/link";
import { History } from "lucide-react";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { LATEST_HISTORY_SQL } from "@/lib/history-query";
import { coverUrl, watchHref } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Riwayat Tontonan", robots: { index: false, follow: false } };

interface Row { title: string; cover: string; slug: string; provider: string; episode: number; progress_sec: number; duration_sec: number; completed: number; }

export default async function RiwayatPage() {
  const visitor = (await cookies()).get("visitor_id")?.value;
  const rows = visitor ? getDb().prepare(LATEST_HISTORY_SQL).all(visitor, 100) as Row[] : [];

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold"><History aria-hidden /> Riwayat Tontonan</h1>
      <p className="mt-2 text-zinc-400">Progres tersimpan otomatis saat menonton. Ketuk untuk melanjutkan.</p>
      {rows.length ? (
        <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r, i) => {
            const pct = r.duration_sec > 0 ? Math.min(100, Math.round((r.progress_sec / r.duration_sec) * 100)) : 0;
            return (
              <li key={i}>
                <Link href={watchHref(r.provider, r.slug, r.episode)} className="flex gap-3 rounded-2xl border border-white/10 bg-[#131316] p-3 hover:border-[#e50914]/50">
                  {r.cover && /* eslint-disable-next-line @next/next/no-img-element */ <img src={coverUrl(r.cover)} alt={`Poster ${r.title}`} loading="lazy" className="h-24 w-16 shrink-0 rounded-lg object-cover" />}
                  <div className="min-w-0">
                    <p className="line-clamp-2 font-semibold">{r.title}</p>
                    <p className="mt-1 text-sm text-zinc-400">Episode {r.episode}{r.completed ? " • Selesai" : pct ? ` • ${pct}%` : ""}</p>
                    <div className="mt-2 h-1.5 w-36 overflow-hidden rounded bg-white/10"><div className="h-full bg-[#e50914]" style={{ width: `${r.completed ? 100 : pct}%` }} /></div>
                    <p className="mt-2 text-xs font-semibold text-[#f26d6d]">Lanjutkan menonton →</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      ) : <p className="mt-6 rounded-2xl border border-white/10 bg-[#131316] p-8 text-center text-zinc-400">Belum ada riwayat. Mulai menonton dari beranda.</p>}
    </main>
  );
}
