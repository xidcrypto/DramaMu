import type { MetadataRoute } from "next";
import { listMedia } from "@/lib/db";

export const revalidate = 3600;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://sure-wave.boxd.sh").replace(/\/$/, "");
  const now = new Date();
  const statics = ["", "/drama/for-you", "/drama/trending", "/drama/latest", "/drama/populer", "/anime", "/komik"]
    .map((p) => ({ url: `${base}${p}`, lastModified: now, changeFrequency: "daily" as const, priority: p === "" ? 1 : 0.8 }));
  let media: MetadataRoute.Sitemap = [];
  try {
    media = listMedia({ hidden: false, limit: 5000 }).map((r) => ({
      url: `${base}${r.provider === "anime" ? "/anime" : r.provider === "komik" ? "/komik" : `/drama/${r.provider}`}/${r.slug}`,
      lastModified: new Date(r.updated_at), changeFrequency: "weekly" as const, priority: 0.6,
    }));
  } catch {}
  return [...statics, ...media];
}
