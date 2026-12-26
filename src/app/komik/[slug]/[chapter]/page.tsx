import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Reader } from "@/components/komik/Reader";
import { resolveDetail, detailMetadata } from "@/lib/resolve-detail";
import { getKomikImages } from "@/lib/providers";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string; chapter: string }> }): Promise<Metadata> {
  const { slug, chapter } = await params;
  const d = await resolveDetail("komik", slug);
  if (!d) return { title: "Chapter tidak ditemukan" };
  const ep = d.episodes.find((e) => String(e.id) === chapter || String(e.number) === chapter);
  return { ...detailMetadata(d), title: `${d.title} Chapter ${ep?.number ?? chapter} — Baca Gratis`.slice(0, 70),
    alternates: { canonical: `/komik/${d.slug}/${chapter}` }, robots: { index: true, follow: true } };
}

export default async function KomikReaderPage({ params }: { params: Promise<{ slug: string; chapter: string }> }) {
  const { slug, chapter } = await params;
  const detail = await resolveDetail("komik", slug);
  if (!detail) notFound();
  const idx = detail.episodes.findIndex((e) => String(e.id) === chapter || String(e.number) === chapter);
  const ep = idx >= 0 ? detail.episodes[idx] : undefined;
  const chapterId = ep?.id || chapter;
  const images = await getKomikImages(chapterId);
  if (!images.length) {
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-xl font-bold">Gambar chapter belum tersedia</h1>
        <p className="mt-2 text-zinc-400">Server sumber belum mengembalikan halaman untuk chapter ini. Coba lagi nanti.</p>
      </main>
    );
  }
  const link = (i: number) => `/komik/${detail.slug}/${encodeURIComponent(String(detail.episodes[i].id || detail.episodes[i].number))}`;
  return (
    <Reader
      title={detail.title}
      chapterLabel={`Chapter ${ep?.number ?? chapter}${ep?.title && ep.title !== `Episode ${ep.number}` ? ` — ${ep.title}` : ""}`}
      images={images}
      prev={idx > 0 ? { href: link(idx - 1), label: `Chapter ${detail.episodes[idx - 1].number}` } : null}
      next={idx >= 0 && idx < detail.episodes.length - 1 ? { href: link(idx + 1), label: `Chapter ${detail.episodes[idx + 1].number}` } : null}
    />
  );
}
