import "server-only";
import { createHash } from "node:crypto";
import { getDb, getSettings } from "./db";
import { ALLOWLIST, SHORT_DRAMA_PROVIDERS } from "./allowlist";

export type FetchResult =
  | { ok: true; status: number; data: unknown; cache: "HIT" | "MISS" | "STALE" }
  | { ok: false; status: number; code: string; message: string; cache?: "STALE" };

const inflight = new Map<string, Promise<FetchResult>>();
const requestTimes: number[] = []; // upstream pacing: max 25/min (limit is 30/min)
let remaining: number | null = null;
let resetAt = 0;

function cacheKey(path: string, params: Record<string, string>) {
  const sorted = Object.keys(params).filter((k) => k !== "apikey").sort()
    .map((k) => `${k}=${params[k]}`).join("&");
  return createHash("sha256").update(`${path}?${sorted}`).digest("hex");
}

interface CacheRow { payload: string; status: number; expires_at: number; }
function readCache(key: string): CacheRow | undefined {
  return getDb().prepare("SELECT payload,status,expires_at FROM api_cache WHERE cache_key=?").get(key) as CacheRow | undefined;
}
function writeCache(key: string, path: string, payload: string, status: number, ttlMin: number) {
  const now = Date.now();
  getDb().prepare(`
    INSERT INTO api_cache(cache_key,path,payload,status,fetched_at,expires_at) VALUES(?,?,?,?,?,?)
    ON CONFLICT(cache_key) DO UPDATE SET payload=excluded.payload,status=excluded.status,fetched_at=excluded.fetched_at,expires_at=excluded.expires_at`)
    .run(key, path, payload, status, now, now + ttlMin * 60000);
}
export function clearApiCache(pathPrefix?: string) {
  const db = getDb();
  if (pathPrefix) db.prepare("DELETE FROM api_cache WHERE path LIKE ?").run(`${pathPrefix}%`);
  else db.prepare("DELETE FROM api_cache").run();
}

async function pace(): Promise<boolean> {
  const now = Date.now();
  while (requestTimes.length && requestTimes[0] < now - 60000) requestTimes.shift();
  if (remaining !== null && remaining <= 2 && resetAt > now) return false;
  if (requestTimes.length >= 25) return false;
  requestTimes.push(now);
  return true;
}

function errorFrom(status: number, body: string): FetchResult {
  let msg = ""; try { msg = (JSON.parse(body) as { message?: string }).message || ""; } catch {}
  if (status === 401) return { ok: false, status: 401, code: "API_KEY_REQUIRED", message: "Endpoint ini memerlukan API key gratis dari admin (set di /admin). Gratis: https://t.me/mugenginga" };
  if (status === 403) return { ok: false, status: 503, code: "UPSTREAM_BLOCKED", message: "Server sumber sedang menolak akses dari server ini. Coba lagi nanti atau atur X-Forwarded-For di /admin." };
  if (status === 429) return { ok: false, status: 429, code: "RATE_LIMITED", message: "Batas permintaan tercapai. Coba lagi sebentar." };
  if (status === 404) return { ok: false, status: 404, code: "NOT_FOUND", message: msg || "Konten tidak ditemukan." };
  return { ok: false, status: 502, code: "UPSTREAM_ERROR", message: msg || "Server sumber sedang bermasalah." };
}

async function doFetch(path: string, params: Record<string, string>, specKey: boolean): Promise<{ status: number; text: string }> {
  const settings = getSettings();
  const url = new URL(`${settings.baseUrl}${path}`);
  for (const [k, v] of Object.entries(params)) if (k !== "apikey") url.searchParams.set(k, v);
  if (specKey && settings.apiKey) url.searchParams.set("apikey", settings.apiKey);
  const headers: Record<string, string> = {
    "User-Agent": "Mozilla/5.0 (compatible; DramaMu/1.0)",
    Accept: "application/json",
  };
  if (settings.xff) headers["X-Forwarded-For"] = settings.xff;
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(20000), cache: "no-store" });
  const rem = res.headers.get("ratelimit-remaining"); const rst = res.headers.get("ratelimit-reset");
  if (rem !== null) remaining = Number(rem);
  if (rst !== null) resetAt = Date.now() + Number(rst) * 1000;
  return { status: res.status, text: await res.text() };
}

/** Fetch a DramaMu endpoint through cache + dedupe + pacing. Validates against the allowlist. */
export async function fetchSansekai(rawPath: string, rawParams: Record<string, string>): Promise<FetchResult> {
  const path = "/" + rawPath.replace(/^\/+/, "");
  const spec = ALLOWLIST[path];
  if (!spec) return { ok: false, status: 404, code: "NOT_FOUND", message: "Endpoint tidak dikenal." };
  const params: Record<string, string> = {};
  for (const k of spec.params) if (k !== "apikey" && rawParams[k] !== undefined) params[k] = String(rawParams[k]).slice(0, 2000);
  for (const r of spec.required) if (!params[r]) return { ok: false, status: 400, code: "BAD_REQUEST", message: `Parameter wajib hilang: ${r}` };
  const provider = path.split("/")[1];
  if (SHORT_DRAMA_PROVIDERS.has(provider) && !params.lang && spec.params.includes("lang")) params.lang = "id";

  const key = cacheKey(path, params);
  const cached = readCache(key);
  if (cached && cached.expires_at > Date.now()) {
    try { return { ok: true, status: cached.status, data: JSON.parse(cached.payload), cache: "HIT" }; } catch {}
  }
  const existing = inflight.get(key);
  if (existing) return existing;

  const task = (async (): Promise<FetchResult> => {
    if (spec.key && !getSettings().apiKey) {
      if (cached) { try { return { ok: true, status: cached.status, data: JSON.parse(cached.payload), cache: "STALE" }; } catch {} }
      return { ok: false, status: 401, code: "API_KEY_REQUIRED", message: "Endpoint ini memerlukan API key gratis. dapatkan key gratis di https://t.me/mugenginga" };
    }
    if (!(await pace())) {
      if (cached) { try { return { ok: true, status: cached.status, data: JSON.parse(cached.payload), cache: "STALE" }; } catch {} }
      return { ok: false, status: 429, code: "RATE_LIMITED", message: "Sedang membatasi permintaan ke server sumber. Coba lagi sebentar." };
    }
    try {
      let r = await doFetch(path, params, Boolean(spec.key));
      if ([429, 502, 503, 504].includes(r.status)) {
        await new Promise((res) => setTimeout(res, 800));
        r = await doFetch(path, params, Boolean(spec.key));
      }
      if (r.status >= 200 && r.status < 300) {
        let data: unknown; try { data = JSON.parse(r.text); } catch { return errorFrom(502, ""); }
        writeCache(key, path, r.text, r.status, spec.ttl);
        return { ok: true, status: r.status, data, cache: "MISS" };
      }
      const err = errorFrom(r.status, r.text);
      if (cached && [401, 403, 429, 502, 503].includes(err.status)) {
        try { return { ok: true, status: cached.status, data: JSON.parse(cached.payload), cache: "STALE" }; } catch {}
      }
      return err;
    } catch {
      if (cached) { try { return { ok: true, status: cached.status, data: JSON.parse(cached.payload), cache: "STALE" }; } catch {} }
      return { ok: false, status: 502, code: "UPSTREAM_ERROR", message: "Tidak dapat menghubungi server sumber." };
    } finally { inflight.delete(key); }
  })();
  inflight.set(key, task);
  return task;
}

export function upstreamHealth() {
  return { remaining, resetAt: resetAt ? new Date(resetAt).toISOString() : null, recentRequests: requestTimes.length };
}
