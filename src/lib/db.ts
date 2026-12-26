import "server-only";
import Database from "better-sqlite3";
import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { MediaItem } from "./types";

let connection: Database.Database | undefined;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS api_cache (
  cache_key TEXT PRIMARY KEY, path TEXT NOT NULL, payload TEXT NOT NULL,
  status INTEGER NOT NULL DEFAULT 200, fetched_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_api_cache_exp ON api_cache(expires_at);
CREATE TABLE IF NOT EXISTS media (
  key TEXT PRIMARY KEY, provider TEXT NOT NULL, category TEXT NOT NULL, external_id TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, cover TEXT NOT NULL, description TEXT DEFAULT '',
  tags_json TEXT DEFAULT '[]', episode_count INTEGER, detail_json TEXT, updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_media_provider ON media(provider);
CREATE INDEX IF NOT EXISTS idx_media_title ON media(title);
CREATE TABLE IF NOT EXISTS watch_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT, visitor_id TEXT NOT NULL,
  media_key TEXT NOT NULL REFERENCES media(key) ON DELETE CASCADE,
  episode INTEGER NOT NULL, progress_sec REAL NOT NULL DEFAULT 0, duration_sec REAL NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL,
  UNIQUE(visitor_id, media_key, episode)
);
CREATE INDEX IF NOT EXISTS idx_history_visitor ON watch_history(visitor_id, updated_at DESC);
CREATE TABLE IF NOT EXISTS favorites (
  visitor_id TEXT NOT NULL, media_key TEXT NOT NULL REFERENCES media(key) ON DELETE CASCADE,
  created_at INTEGER NOT NULL, PRIMARY KEY (visitor_id, media_key)
);
CREATE TABLE IF NOT EXISTS search_log (id INTEGER PRIMARY KEY AUTOINCREMENT, query TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS admin_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, detail TEXT DEFAULT '', created_at INTEGER NOT NULL
);
`;

export function getDb() {
  if (connection) return connection;
  const directory = path.join(process.cwd(), "data");
  mkdirSync(directory, { recursive: true });
  const db = new Database(path.join(directory, "sansekai.db"), { timeout: 5000 });
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.transaction(() => {
    db.exec(SCHEMA);
    const cols = db.pragma("table_info(media)") as { name: string }[];
    const names = cols.map((c) => c.name);
    if (!names.includes("hidden")) db.exec("ALTER TABLE media ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0");
    if (!names.includes("featured")) db.exec("ALTER TABLE media ADD COLUMN featured INTEGER NOT NULL DEFAULT 0");
    if (!names.includes("views")) db.exec("ALTER TABLE media ADD COLUMN views INTEGER NOT NULL DEFAULT 0");
  })();
  connection = db;
  return db;
}

/* ---------- settings (admin-managed, override env) ---------- */
export interface AppSettings { baseUrl: string; apiKey: string; xff: string; }
export function getSettings(): AppSettings {
  const db = getDb();
  const rows = db.prepare("SELECT key,value FROM settings").all() as { key: string; value: string }[];
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    baseUrl: (m.base_url || process.env.SANSEKAI_BASE_URL || "https://api.sansekai.my.id/api").replace(/\/$/, ""),
    apiKey: m.api_key ?? process.env.SANSEKAI_API_KEY ?? "",
    xff: m.xff ?? process.env.SANSEKAI_XFF ?? "",
  };
}
export function setSettings(patch: Partial<AppSettings>) {
  const db = getDb(); const now = Date.now();
  const map: Record<string, string | undefined> = {
    base_url: patch.baseUrl, api_key: patch.apiKey, xff: patch.xff,
  };
  const stmt = db.prepare("INSERT INTO settings(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at");
  for (const [k, v] of Object.entries(map)) if (v !== undefined) stmt.run(k, v, now);
}
export function clearSetting(key: "apiKey" | "xff" | "baseUrl") {
  const col = key === "apiKey" ? "api_key" : key === "xff" ? "xff" : "base_url";
  getDb().prepare("DELETE FROM settings WHERE key=?").run(col);
}
export function audit(action: string, detail = "") {
  try { getDb().prepare("INSERT INTO admin_audit(action,detail,created_at) VALUES(?,?,?)").run(action, detail.slice(0, 500), Date.now()); } catch {}
}

/* ---------- admin auth (HMAC session cookie) ---------- */
const ADMIN_USER = () => process.env.ADMIN_USERNAME || "admin";
const ADMIN_PASS = () => process.env.ADMIN_PASSWORD || "";
const SESSION_SECRET = () => process.env.ADMIN_SESSION_SECRET || process.env.REVALIDATE_SECRET || "";
export function adminConfigured() { return Boolean(ADMIN_PASS() && SESSION_SECRET()); }
export function checkAdminCredentials(user: string, pass: string) {
  if (!adminConfigured()) return false;
  const a = Buffer.from(user), b = Buffer.from(ADMIN_USER());
  const c = Buffer.from(pass), d = Buffer.from(ADMIN_PASS());
  if (a.length !== b.length || c.length !== d.length) return false;
  return timingSafeEqual(a, b) && timingSafeEqual(c, d);
}
export function createAdminToken() {
  const exp = String(Date.now() + 1000 * 60 * 60 * 12);
  const sig = createHmac("sha256", SESSION_SECRET()).update(exp).digest("hex");
  return `${exp}.${sig}`;
}
export function verifyAdminToken(token: string | undefined | null) {
  if (!token || !adminConfigured()) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const expected = createHmac("sha256", SESSION_SECRET()).update(exp).digest("hex");
  const a = Buffer.from(sig), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/* ---------- media store ---------- */
export interface MediaRow {
  key: string; provider: string; category: string; external_id: string; slug: string;
  title: string; cover: string; description: string; tags_json: string;
  episode_count: number | null; detail_json: string | null; updated_at: number;
  hidden: number; featured: number; views: number;
}
export function upsertMedia(item: MediaItem) {
  const db = getDb();
  db.prepare(`
    INSERT INTO media(key,provider,category,external_id,slug,title,cover,description,tags_json,episode_count,detail_json,updated_at)
    VALUES(@key,@provider,@category,@id,@slug,@title,@cover,@description,@tags,@ep,@detail,@now)
    ON CONFLICT(key) DO UPDATE SET slug=excluded.slug,title=excluded.title,cover=excluded.cover,
      description=excluded.description,tags_json=excluded.tags_json,episode_count=excluded.episode_count,
      detail_json=excluded.detail_json,updated_at=excluded.updated_at`)
    .run({
      key: `${item.provider}:${item.id}`, provider: item.provider, category: item.category, id: item.id,
      slug: item.slug, title: item.title, cover: item.cover, description: item.description,
      tags: JSON.stringify(item.tags), ep: item.episodeCount ?? null,
      detail: JSON.stringify(item.extra ?? {}), now: Date.now(),
    });
}
export function getMedia(key: string): MediaRow | undefined {
  return getDb().prepare("SELECT * FROM media WHERE key=?").get(key) as MediaRow | undefined;
}
export function getMediaBySlug(slug: string): MediaRow | undefined {
  return getDb().prepare("SELECT * FROM media WHERE slug=?").get(slug) as MediaRow | undefined;
}
export function listMedia(opts: { provider?: string; category?: string; q?: string; hidden?: boolean; featured?: boolean; limit?: number; offset?: number; order?: string } = {}): MediaRow[] {
  const where: string[] = []; const args: unknown[] = [];
  if (opts.provider) { where.push("provider=?"); args.push(opts.provider); }
  if (opts.category) { where.push("category=?"); args.push(opts.category); }
  if (opts.q) { where.push("title LIKE ?"); args.push(`%${opts.q}%`); }
  if (opts.hidden !== undefined) { where.push("hidden=?"); args.push(opts.hidden ? 1 : 0); }
  if (opts.featured !== undefined) { where.push("featured=?"); args.push(opts.featured ? 1 : 0); }
  const order = opts.order === "views" ? "views DESC" : opts.order === "title" ? "title ASC" : "updated_at DESC";
  return getDb().prepare(`SELECT * FROM media ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(...args, opts.limit ?? 200, opts.offset ?? 0) as MediaRow[];
}
export function setMediaHidden(key: string, hidden: boolean) {
  getDb().prepare("UPDATE media SET hidden=?,updated_at=? WHERE key=?").run(hidden ? 1 : 0, Date.now(), key);
}
export function setMediaFeatured(key: string, featured: boolean) {
  getDb().prepare("UPDATE media SET featured=?,updated_at=? WHERE key=?").run(featured ? 1 : 0, Date.now(), key);
}
export function incrementViews(key: string) {
  try { getDb().prepare("UPDATE media SET views=views+1 WHERE key=?").run(key); } catch {}
}
export function deleteMedia(key: string) {
  getDb().prepare("DELETE FROM media WHERE key=?").run(key);
}
export function mediaStats() {
  const db = getDb();
  const one = (sql: string) => (db.prepare(sql).get() as Record<string, number>).n;
  return {
    total: one("SELECT COUNT(*) n FROM media"),
    hidden: one("SELECT COUNT(*) n FROM media WHERE hidden=1"),
    featured: one("SELECT COUNT(*) n FROM media WHERE featured=1"),
    views: one("SELECT COALESCE(SUM(views),0) n FROM media"),
    favorites: one("SELECT COUNT(*) n FROM favorites"),
    history: one("SELECT COUNT(*) n FROM watch_history"),
    cacheEntries: one("SELECT COUNT(*) n FROM api_cache"),
    providers: (db.prepare("SELECT provider,COUNT(*) n FROM media GROUP BY provider").all() as { provider: string; n: number }[]),
  };
}
export function rowToItem(r: MediaRow): MediaItem {
  let extra: Record<string, unknown> = {};
  try { extra = JSON.parse(r.detail_json || "{}"); } catch {}
  let tags: string[] = [];
  try { tags = JSON.parse(r.tags_json || "[]"); } catch {}
  return {
    id: r.external_id, provider: r.provider as MediaItem["provider"], category: r.category as MediaItem["category"],
    slug: r.slug, title: r.title, cover: r.cover, description: r.description, tags,
    episodeCount: r.episode_count ?? undefined, extra,
  };
}
