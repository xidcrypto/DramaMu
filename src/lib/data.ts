import "server-only";
import { getDb, listMedia, rowToItem } from "./db";
import { fetchCatalog } from "./providers";
import type { MediaItem } from "./types";

export interface HomeSection { title: string; provider: string; items: MediaItem[]; href: string; }

const HOME_SOURCES: { title: string; provider: MediaItem["provider"]; path: string; params: Record<string, string>; href: string }[] = [
  { title: "Sedang Trending", provider: "dramabox", path: "/dramabox/trending", params: {}, href: "/drama/trending" },
  { title: "Untukmu • PineDrama", provider: "pinedrama", path: "/pinedrama/foryou", params: {}, href: "/drama/for-you" },
  { title: "ShortMax", provider: "shortmax", path: "/shortmax/foryou", params: { page: "1" }, href: "/drama/shortmax" },
  { title: "Melolo Trending", provider: "melolo", path: "/melolo/trending", params: {}, href: "/drama/trending" },
  { title: "MyDrama Populer", provider: "mydrama", path: "/mydrama/populer", params: {}, href: "/drama/populer" },
  { title: "FlickReels", provider: "flickreels", path: "/flickreels/foryou", params: { page: "1" }, href: "/drama/for-you" },
  { title: "GoodShort", provider: "goodshort", path: "/goodshort/trending", params: {}, href: "/drama/trending" },
  { title: "NetShort", provider: "netshort", path: "/netshort/foryou", params: { page: "1" }, href: "/drama/for-you" },
  { title: "ReelShort", provider: "reelshort", path: "/reelshort/foryou", params: { page: "1" }, href: "/drama/for-you" },
  { title: "FreeReels", provider: "freereels", path: "/freereels/foryou", params: { offset: "1" }, href: "/drama/for-you" },
  { title: "Anime Terbaru", provider: "anime", path: "/anime/get-latest", params: {}, href: "/anime" },
  { title: "Komik Populer", provider: "komik", path: "/komik/get-popular", params: { page: "1" }, href: "/komik" },
];

export async function getHomeSections(): Promise<HomeSection[]> {
  const settled = await Promise.allSettled(HOME_SOURCES.map(async (s) => {
    const items = await fetchCatalog(s.provider, s.path, s.params);
    return { title: s.title, provider: s.provider, items: items.slice(0, 18), href: s.href };
  }));
  const sections: HomeSection[] = [];
  settled.forEach((r, i) => {
    if (r.status === "fulfilled" && r.value.items.length) sections.push(r.value);
    void i;
  });
  // Fallback: previously cached media (visible only)
  if (!sections.length) {
    const rows = listMedia({ hidden: false, limit: 60 });
    const byProvider = new Map<string, MediaItem[]>();
    for (const row of rows) {
      const item = rowToItem(row);
      const arr = byProvider.get(item.provider) ?? [];
      arr.push(item); byProvider.set(item.provider, arr);
    }
    for (const [provider, items] of byProvider) {
      sections.push({ title: provider, provider, items: items.slice(0, 18), href: provider === "anime" ? "/anime" : provider === "komik" ? "/komik" : "/drama/for-you" });
    }
  }
  return sections;
}

export function getFeatured(): MediaItem[] {
  return listMedia({ hidden: false, featured: true, limit: 5 }).map(rowToItem);
}
export function getContinueWatching(visitorId: string) {
  return getDb().prepare(`
    SELECT h.episode, h.progress_sec, h.duration_sec, h.completed, m.title, m.cover, m.slug, m.provider, m.key
    FROM watch_history h JOIN media m ON m.key=h.media_key
    WHERE h.visitor_id=? AND m.hidden=0 ORDER BY h.updated_at DESC LIMIT 12`).all(visitorId);
}
export function logSearch(q: string) {
  try { getDb().prepare("INSERT INTO search_log(query,created_at) VALUES(?,?)").run(q.slice(0, 200), Date.now()); } catch {}
}
