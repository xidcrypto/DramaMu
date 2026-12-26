import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DetailView } from "@/components/detail/DetailView";
import { resolveDetail, detailMetadata } from "@/lib/resolve-detail";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = await resolveDetail("komik", slug);
  if (!d) return { title: "Komik tidak ditemukan" };
  return { ...detailMetadata(d), alternates: { canonical: `/komik/${d.slug}` } };
}

export default async function KomikDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const detail = await resolveDetail("komik", slug);
  if (!detail) notFound();
  return <DetailView detail={detail} />;
}
