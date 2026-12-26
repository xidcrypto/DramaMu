import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VerticalFeed } from "@/components/player/VerticalFeed";
import { resolveDetail, detailMetadata } from "@/lib/resolve-detail";
import { JsonLd } from "@/components/seo/JsonLd";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ provider: string; slug: string; episode: string }> }): Promise<Metadata> {
  const { provider, slug, episode } = await params;
  const d = await resolveDetail(provider, slug);
  return d ? detailMetadata(d, Number(episode)) : { title: "Tontonan tidak ditemukan" };
}

export default async function WatchPage({ params }: { params: Promise<{ provider: string; slug: string; episode: string }> }) {
  const { provider, slug, episode } = await params;
  const detail = await resolveDetail(provider, slug);
  if (!detail) notFound();
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "VideoObject", name: `${detail.title} Episode ${episode}`,
        description: detail.description, thumbnailUrl: detail.cover ? [detail.cover] : undefined, uploadDate: new Date().toISOString() }} />
      <h1 className="sr-only">{detail.title} Episode {episode}</h1>
      <VerticalFeed detail={detail} startEpisode={Number(episode) || 1} />
    </>
  );
}
