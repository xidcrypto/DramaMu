import "server-only";
import { getMediaBySlug, incrementViews, rowToItem } from "./db";
import { getDetail } from "./providers";
import { mediaId } from "./slug";
import type { DramaDetail, Provider } from "./types";

export async function resolveDetail(provider: string, slug: string): Promise<DramaDetail | null> {
  const row = getMediaBySlug(slug);
  const known = row && !row.hidden ? rowToItem(row) : undefined;
  const id = known?.id ?? mediaId(slug);
  const detail = await getDetail(provider as Provider, id, known);
  if (detail && row) incrementViews(row.key);
  return detail;
}
export function detailMetadata(d: DramaDetail, episode?: number) {
  const title = episode ? `${d.title} Episode ${episode}` : d.title;
  return {
    title: `${title} Sub Indo — Nonton Gratis`.slice(0, 70),
    description: `${(d.description || `Nonton ${d.title} sub Indo gratis tanpa login.`).slice(0, 155)} … Nonton gratis tanpa login di DramaMu.`,
    alternates: { canonical: episode ? `/watch/${d.provider}/${d.slug}/${episode}` : `/drama/${d.provider}/${d.slug}` },
    openGraph: { type: "video.other" as const, title, description: d.description.slice(0, 200), images: d.cover ? [{ url: d.cover }] : undefined, siteName: "DramaMu", locale: "id_ID" },
    twitter: { card: "summary_large_image" as const, title, description: d.description.slice(0, 200), images: d.cover ? [d.cover] : undefined },
  };
}
