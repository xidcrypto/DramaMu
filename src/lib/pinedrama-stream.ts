type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as RecordValue : undefined;
}

function httpUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return undefined;
    return value;
  } catch { return undefined; }
}

/** PineDrama returns signed, extensionless URLs in explicit video fields. */
export function findPineDramaStreamUrl(raw: unknown): string | undefined {
  const data = record(raw);
  if (!data) return undefined;
  const best = httpUrl(data.best_url);
  if (best) return best;
  const sources = [record(data.main), record(data.alt)];
  for (const field of ["indo_hd_cdn_urls", "indo_cdn_urls", "cdn_urls"]) {
    for (const source of sources) {
      const urls = source?.[field];
      if (!Array.isArray(urls)) continue;
      for (const candidate of urls) {
        const url = httpUrl(candidate);
        if (url) return url;
      }
    }
  }
  return undefined;
}
