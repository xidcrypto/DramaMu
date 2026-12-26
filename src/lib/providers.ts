import "server-only";
import { fetchSansekai } from "./api-client";
import { upsertMedia } from "./db";
import { stripHtml } from "./sanitize";
import { mediaSlug } from "./slug";
import { findPineDramaStreamUrl } from "./pinedrama-stream";
import type { DramaDetail, Episode, MediaItem, Provider, StreamInfo } from "./types";

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const pick = (o: Rec, keys: string[]): unknown => { for (const k of keys) if (o[k] !== undefined && o[k] !== null && o[k] !== "") return o[k]; return undefined; };
const str = (v: unknown) => (v === undefined || v === null ? "" : String(v));
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : undefined; };

const CATEGORY: Record<Provider, MediaItem["category"]> = {
  pinedrama: "drama", dramabox: "drama", reelshort: "drama", shortmax: "drama", goodshort: "drama",
  netshort: "drama", melolo: "drama", mydrama: "drama", flickreels: "drama", freereels: "drama",
  anime: "anime", komik: "komik",
};

/** Find first list at any of the known nesting paths. */
function unwrapList(raw: unknown): Rec[] {
  if (Array.isArray(raw)) return raw.filter(isRec);
  if (!isRec(raw)) return [];
  const paths: string[][] = [
    ["collections"], ["results"], ["contentInfos"], ["items"],
    ["data", "records"], ["data", "books"], ["data", "list"], ["data", "items"],
    ["simpleSearchResult"], ["data"],
  ];
  for (const p of paths) {
    let cur: unknown = raw;
    for (const k of p) cur = isRec(cur) ? cur[k] : undefined;
    if (Array.isArray(cur)) {
      // GoodShort: records[] each carry items[] -> flatten one level
      const flat: Rec[] = [];
      for (const el of cur) {
        if (isRec(el) && Array.isArray(el.items)) flat.push(...(el.items as unknown[]).filter(isRec));
        else if (isRec(el)) flat.push(el);
      }
      if (flat.length) return flat;
    }
  }
  // FreeReels nested: data.items[].items[]
  const di = isRec(raw.data) && Array.isArray(raw.data.items) ? (raw.data.items as unknown[]) : [];
  const out: Rec[] = [];
  for (const g of di) if (isRec(g) && Array.isArray(g.items)) out.push(...(g.items as unknown[]).filter(isRec));
  return out;
}

const FIELD_MAP: Partial<Record<Provider, { id: string[]; title: string[]; cover: string[]; desc: string[]; ep: string[]; tags: string[] }>> = {
  pinedrama: { id: ["collection_id", "id"], title: ["title"], cover: ["cover"], desc: ["description"], ep: ["total_episodes"], tags: ["tags"] },
  dramabox: { id: ["bookId", "id"], title: ["bookName", "title"], cover: ["coverWap", "cover"], desc: ["introduction", "description"], ep: ["chapterCount"], tags: ["tagList", "tags"] },
  reelshort: { id: ["bookId", "id"], title: ["title", "bookTitle"], cover: ["cover"], desc: ["description"], ep: ["totalEpisodes"], tags: ["tags"] },
  shortmax: { id: ["shortPlayId", "id"], title: ["name", "shortPlayName", "title"], cover: ["cover", "picUrl"], desc: ["summary", "description"], ep: ["totalEpisodes"], tags: ["tags"] },
  goodshort: { id: ["bookId", "id"], title: ["bookName", "title"], cover: ["image", "bookCover", "cover"], desc: ["introduction", "description"], ep: ["totalEpisodes"], tags: ["tags"] },
  netshort: { id: ["shortPlayId", "id"], title: ["shortPlayName", "title"], cover: ["shortPlayCover", "cover"], desc: ["shotIntroduce", "description"], ep: ["episodeCount"], tags: ["shortPlayLabels", "tags"] },
  melolo: { id: ["book_id", "id"], title: ["book_name", "title"], cover: ["thumb_url", "cover"], desc: ["abstract", "description"], ep: ["episode_cnt", "episode_count"], tags: ["tags"] },
  mydrama: { id: ["id"], title: ["title"], cover: ["cover"], desc: ["description"], ep: ["totalEpisodes"], tags: ["tags"] },
  flickreels: { id: ["playlet_id", "id"], title: ["title"], cover: ["cover"], desc: ["introduce", "description"], ep: ["upload_num"], tags: ["tags"] },
  freereels: { id: ["key", "id"], title: ["title"], cover: ["cover"], desc: ["desc", "description"], ep: ["episode_count"], tags: ["tags"] },
  anime: { id: ["url", "series_id", "id"], title: ["judul", "title"], cover: ["cover"], desc: ["sinopsis", "description"], ep: ["chapter"], tags: ["genre", "tags"] },
  komik: { id: ["manga_id", "id"], title: ["title"], cover: ["cover_image_url", "cover"], desc: ["description"], ep: ["chapter_count"], tags: ["tags", "genre"] },
};

export function normalizeOne(provider: Provider, raw: Rec): MediaItem | null {
  const f = FIELD_MAP[provider];
  if (!f) return null;
  // Note: GoodShort trending items carry actionType READER yet are valid dramas (bookId present) — do not skip.
  const id = str(pick(raw, f.id));
  const title = stripHtml(pick(raw, f.title));
  if (!id || !title) return null;
  let cover = str(pick(raw, f.cover));
  const covers = pick(raw, ["cover_urls"]);
  if (!cover && Array.isArray(covers) && covers.length) cover = str(covers[0]);
  const tagsRaw = pick(raw, f.tags);
  const tags = Array.isArray(tagsRaw) ? tagsRaw.map((t) => stripHtml(isRec(t) ? pick(t, ["name", "title"]) : t)).filter((t) => Boolean(t) && !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(t)) : [];
  const epRaw = pick(raw, f.ep);
  const episodeCount = Array.isArray(epRaw) ? epRaw.length : num(epRaw);
  const extra: Record<string, unknown> = {};
  for (const k of ["vid", "key", "url", "bookId", "shortPlayId", "collection_id", "chapterUrlId"]) {
    if (raw[k] !== undefined) extra[k] = raw[k];
  }
  return {
    id, provider, category: CATEGORY[provider],
    slug: mediaSlug(provider, title, id),
    title, cover, description: stripHtml(pick(raw, f.desc)),
    tags, episodeCount: episodeCount && episodeCount > 0 ? episodeCount : undefined, extra,
  };
}

export function normalizeList(provider: Provider, raw: unknown): MediaItem[] {
  const seen = new Set<string>(); const out: MediaItem[] = [];
  for (const rec of unwrapList(raw)) {
    const item = normalizeOne(provider, rec);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id); out.push(item);
  }
  return out;
}

function persist(items: MediaItem[]) { for (const i of items) { try { upsertMedia(i); } catch {} } }

export async function fetchCatalog(provider: Provider, path: string, params: Record<string, string> = {}): Promise<MediaItem[]> {
  const r = await fetchSansekai(path, params);
  if (!r.ok) return [];
  const items = normalizeList(provider, r.data);
  persist(items);
  return items;
}

const DETAIL_PATH: Record<Provider, (id: string) => [string, Record<string, string>]> = {
  pinedrama: (id) => ["/pinedrama/detail", { collection_id: id }],
  dramabox: (id) => ["/dramabox/details", { bookId: id }],
  reelshort: (id) => ["/reelshort/details", { bookId: id }],
  shortmax: (id) => ["/shortmax/detail", { shortPlayId: id }],
  goodshort: (id) => ["/goodshort/detail", { bookId: id }],
  netshort: (id) => ["/netshort/detail", { shortPlayId: id }],
  melolo: (id) => ["/melolo/detail", { book_id: id }],
  mydrama: (id) => ["/mydrama/detail", { dramaId: id }],
  flickreels: (id) => ["/flickreels/detail", { playlet_id: id }],
  freereels: (id) => ["/freereels/detailAndAllEpisode", { key: id }],
  anime: (id) => ["/anime/get-detail", { urlId: id }],
  komik: (id) => ["/komik/get-detail", { manga_id: id }],
};

const KEY_PROVIDERS = new Set<Provider>(["pinedrama", "dramabox", "reelshort", "shortmax", "netshort", "melolo", "mydrama", "flickreels", "freereels"]);

function toEpisodes(raw: unknown): Episode[] {
  const arr: Rec[] = Array.isArray(raw) ? raw.filter(isRec)
    : isRec(raw) && Array.isArray(raw.chapters) ? (raw.chapters as Rec[])
    : isRec(raw) && Array.isArray(raw.episodes) ? (raw.episodes as Rec[])
    : isRec(raw) && isRec(raw.data) && Array.isArray(raw.data.chapters) ? (raw.data.chapters as Rec[])
    : isRec(raw) && isRec(raw.data) && Array.isArray(raw.data.episodes) ? (raw.data.episodes as Rec[])
    : [];
  return arr.map((e, i) => ({
    number: num(pick(e, ["episodeNumber", "episode_number", "chapter_number", "number", "idx", "index"])) ?? i + 1,
    title: stripHtml(pick(e, ["title", "chapter_title", "name"])) || `Episode ${i + 1}`,
    id: str(pick(e, ["chapter_id", "vid", "url", "id", "videoId"])) || undefined,
  })).sort((a, b) => a.number - b.number);
}

export async function getDetail(provider: Provider, id: string, known?: MediaItem): Promise<DramaDetail | null> {
  const [path, params] = DETAIL_PATH[provider](id);
  const r = await fetchSansekai(path, params);
  if (!r.ok) return known ? { ...known, episodes: synthesize(known), streamRequiresKey: KEY_PROVIDERS.has(provider) } : null;
  const raw: Rec = isRec(r.data) ? r.data : {};
  const inner: Rec = provider === "mydrama" && isRec(raw.drama) ? (raw.drama as Rec)
    : provider === "flickreels" && isRec(raw.drama) ? (raw.drama as Rec)
    : provider === "shortmax" && isRec(raw.data) ? (raw.data as Rec)
    : provider === "melolo" && isRec(raw.data) ? (raw.data as Rec)
    : provider === "anime" && Array.isArray(raw.data) && isRec(raw.data[0]) ? (raw.data[0] as Rec)
    : provider === "komik" && isRec(raw.data) ? (raw.data as Rec)
    : provider === "goodshort" && isRec(raw.data) && isRec((raw.data as Rec).book) ? ((raw.data as Rec).book as Rec)
    : provider === "goodshort" && isRec(raw.data) ? (raw.data as Rec)
    : provider === "reelshort" && isRec(raw.data) ? (raw.data as Rec)
    : raw;
  const normalized = normalizeOne(provider, inner) ?? known;
  if (!normalized) return null;
  const merged: MediaItem = {
    ...normalized,
    description: normalized.description || known?.description || "",
    cover: normalized.cover || known?.cover || "",
    episodeCount: normalized.episodeCount ?? known?.episodeCount,
    extra: { ...known?.extra, ...normalized.extra, ...pickExtra(raw, inner) },
  };
  let episodes = provider === "anime" ? toEpisodes(inner.chapter ?? []) : toEpisodes(raw.data ?? raw);
  if (!episodes.length && provider === "goodshort") {
    const er = await fetchSansekai("/goodshort/get-allepisode", { bookId: id });
    if (er.ok) episodes = toEpisodes(isRec(er.data) && isRec(er.data.data) ? er.data.data : er.data);
  }
  if (!episodes.length && provider === "komik") {
    const cr = await fetchSansekai("/komik/get-chapterlist", { manga_id: id, page: "1", page_size: "100" });
    if (cr.ok && isRec(cr.data) && Array.isArray(cr.data.data)) episodes = toEpisodes(cr.data.data);
  }
  if (!episodes.length) episodes = synthesize(merged);
  merged.episodeCount = merged.episodeCount ?? episodes.length;
  try { upsertMedia(merged); } catch {}
  return { ...merged, episodes, streamRequiresKey: KEY_PROVIDERS.has(provider) };
}

function pickExtra(...recs: Rec[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const r of recs) for (const k of ["vid", "key", "url"]) if (r[k] !== undefined) out[k] = r[k];
  if (isRec(recs[0]?.data)) for (const k of ["vid"]) if ((recs[0].data as Rec)[k] !== undefined) out[k] = (recs[0].data as Rec)[k];
  const bookInfo = isRec(recs[0]?.data) && isRec((recs[0].data as Rec).book_info) ? ((recs[0].data as Rec).book_info as Rec) : undefined;
  if (bookInfo) for (const k of ["vid"]) if (bookInfo[k] !== undefined) out[k] = bookInfo[k];
  return out;
}

function synthesize(item: MediaItem): Episode[] {
  const n = item.episodeCount ?? 0;
  return Array.from({ length: Math.min(n, 500) }, (_, i) => ({ number: i + 1, title: `Episode ${i + 1}` }));
}

function findStreamUrl(raw: unknown, depth = 0): string | undefined {
  if (depth > 6) return undefined;
  if (typeof raw === "string") return /^https?:\/\//.test(raw) && /\.(mp4|m3u8)(\?|$)/i.test(raw) ? raw : undefined;
  if (Array.isArray(raw)) { for (const el of raw) { const u = findStreamUrl(el, depth + 1); if (u) return u; } return undefined; }
  if (isRec(raw)) {
    for (const k of ["streamUrl", "playUrl", "videoUrl", "url", "m3u8", "mp4", "stream", "link"]) {
      const u = findStreamUrl(raw[k], depth + 1); if (u) return u;
    }
    for (const v of Object.values(raw)) { const u = findStreamUrl(v, depth + 1); if (u) return u; }
  }
  return undefined;
}

export class StreamError extends Error { constructor(public code: string, message: string, public status = 502) { super(message); } }

export async function resolveStream(provider: Provider, item: MediaItem, episode: Episode): Promise<StreamInfo> {
  const id = item.id; const ep = String(episode.number);
  const call = async (path: string, params: Record<string, string>) => {
    const r = await fetchSansekai(path, params);
    if (!r.ok) throw new StreamError(r.code, r.message, r.status);
    return r.data;
  };
  let url: string | undefined;
  switch (provider) {
    case "pinedrama": {
      const data = await call("/pinedrama/get-episode", { collection_id: id, episodeNumber: ep });
      url = findPineDramaStreamUrl(data) ?? findStreamUrl(data);
      break;
    }
    case "reelshort": url = findStreamUrl(await call("/reelshort/get-episode", { bookId: id, episodeNumber: ep })); break;
    case "shortmax": url = findStreamUrl(await call("/shortmax/get-episodes", { shortPlayId: id, episodeNumber: ep })); break;
    case "netshort": url = findStreamUrl(await call("/netshort/get-episodes", { shortPlayId: id, episodeNumber: ep })); break;
    case "mydrama": url = findStreamUrl(await call("/mydrama/episode", { dramaId: id, episodeNumber: ep })); break;
    case "flickreels": url = findStreamUrl(await call("/flickreels/get-episodes", { playlet_id: id, episodeNumber: ep })); break;
    case "melolo": {
      const vid = episode.id || str(item.extra?.vid);
      if (!vid) throw new StreamError("NOT_FOUND", "ID video Melolo tidak ditemukan. Muat ulang halaman detail.");
      url = findStreamUrl(await call("/melolo/get-episode", { videoId: vid }));
      break;
    }
    case "dramabox": {
      const data = await call("/dramabox/get-allepisode", { bookId: id });
      const enc = findEpisodeUrl(data, episode.number) ?? findStreamUrl(data);
      if (enc && /\.encrypt\.mp4/i.test(enc)) {
        const dec = await call("/dramabox/decrypt-url-video", { url: enc });
        url = findStreamUrl(dec) ?? (isRec(dec) ? str(dec.streamUrl) : undefined);
      } else url = enc;
      break;
    }
    case "goodshort": {
      const data = await call("/goodshort/get-allepisode", { bookId: id });
      const u = findEpisodeUrl(data, episode.number) ?? findStreamUrl(data);
      if (u && /\.m3u8(\?|$)/i.test(u)) {
        const dec = await fetchSansekai("/goodshort/decrypt", { url: u });
        url = (dec.ok ? findStreamUrl(dec.data) : undefined) ?? u;
      } else url = u;
      break;
    }
    case "freereels": {
      const data = await call("/freereels/detailAndAllEpisode", { key: id });
      url = findEpisodeUrl(data, episode.number) ?? findStreamUrl(data);
      break;
    }
    case "anime": {
      const chap = episode.id || "";
      if (!chap) throw new StreamError("NOT_FOUND", "URL chapter anime tidak ditemukan.");
      const data = await call("/anime/get-video", { chapterUrlId: chap, reso: "720p" });
      url = findStreamUrl(data);
      break;
    }
    case "komik": throw new StreamError("NOT_FOUND", "Komik dibaca di halaman reader, bukan player video.", 400);
  }
  if (!url) throw new StreamError("STREAM_UNAVAILABLE", "URL stream tidak ditemukan dari server sumber untuk episode ini.");
  return { url, type: /\.m3u8(\?|$)/i.test(url) ? "hls" : "mp4" };
}

function findEpisodeUrl(raw: unknown, epNumber: number): string | undefined {
  if (Array.isArray(raw)) {
    for (const el of raw) { const u = findEpisodeUrl(el, epNumber); if (u) return u; }
    return undefined;
  }
  if (isRec(raw)) {
    const n = num(pick(raw, ["episodeNumber", "episode_number", "chapter_number", "number", "idx"]));
    const mine = n === undefined || n === epNumber;
    if (mine) { const u = findStreamUrl(raw); if (u && n !== undefined) return u; }
    for (const v of Object.values(raw)) { const u = findEpisodeUrl(v, epNumber); if (u) return u; }
  }
  return undefined;
}

export const SEARCH_SOURCES: { provider: Provider; path: (q: string) => [string, Record<string, string>] }[] = [
  { provider: "dramabox", path: (q) => ["/dramabox/search", { query: q }] },
  { provider: "pinedrama", path: (q) => ["/pinedrama/search", { query: q }] },
  { provider: "shortmax", path: (q) => ["/shortmax/search", { query: q }] },
  { provider: "melolo", path: (q) => ["/melolo/search", { query: q }] },
  { provider: "mydrama", path: (q) => ["/mydrama/search", { query: q }] },
  { provider: "flickreels", path: (q) => ["/flickreels/search", { query: q }] },
  { provider: "goodshort", path: (q) => ["/goodshort/search", { query: q }] },
  { provider: "netshort", path: (q) => ["/netshort/search", { query: q }] },
  { provider: "reelshort", path: (q) => ["/reelshort/search", { query: q, page: "1" }] },
  { provider: "freereels", path: (q) => ["/freereels/search", { query: q }] },
  { provider: "anime", path: (q) => ["/anime/get-search", { query: q }] },
  { provider: "komik", path: (q) => ["/komik/get-search", { query: q }] },
];

export async function searchAll(query: string): Promise<MediaItem[]> {
  const results = await Promise.allSettled(SEARCH_SOURCES.map(async (s) => {
    const [path, params] = s.path(query);
    const r = await fetchSansekai(path, params);
    if (!r.ok) return [] as MediaItem[];
    const items = normalizeList(s.provider, r.data);
    persist(items);
    return items;
  }));
  const seen = new Set<string>(); const out: MediaItem[] = [];
  for (const r of results) if (r.status === "fulfilled") for (const i of r.value) {
    const k = `${i.provider}:${i.id}`; if (!seen.has(k)) { seen.add(k); out.push(i); }
  }
  return out;
}

export async function getKomikImages(chapterId: string): Promise<string[]> {
  const r = await fetchSansekai("/komik/get-image", { chapter_id: chapterId });
  if (!r.ok || !isRec(r.data) || !isRec(r.data.data)) return [];
  const ch = (r.data.data as Rec).chapter;
  const urls = isRec(ch) && Array.isArray(ch.data) ? (ch.data as unknown[]) : [];
  return urls.filter((u): u is string => typeof u === "string");
}
