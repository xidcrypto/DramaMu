import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DetailView } from "@/components/detail/DetailView";
import { resolveDetail, detailMetadata } from "@/lib/resolve-detail";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = await resolveDetail("anime", slug);
  if (!d) return { title: "Anime tidak ditemukan" };
  return { ...detailMetadata(d), alternates: { canonical: `/anime/${d.slug}` } };
}

export default async function AnimeDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const detail = await resolveDetail("anime", slug);
  if (!detail) notFound();
  return <DetailView detail={detail} />;
}
