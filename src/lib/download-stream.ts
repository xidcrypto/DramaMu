import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { request } from "node:https";
import { Readable } from "node:stream";
import type { IncomingMessage } from "node:http";

const blocked = new BlockList();
for (const [network, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24],
  ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(network, bits, "ipv4");
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
blocked.addSubnet("2001::", 23, "ipv6");
blocked.addSubnet("2001:db8::", 32, "ipv6");
blocked.addSubnet("2002::", 16, "ipv6");

export function isPublicAddress(address: string) {
  const family = isIP(address);
  return family === 4 ? !blocked.check(address, "ipv4")
    : family === 6 && globalV6.check(address, "ipv6") && !blocked.check(address, "ipv6");
}

export function validateDownloadUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) throw new Error("INVALID_DOWNLOAD_URL");
  if (/encrypt|decrypt/i.test(url.pathname) || /\.m3u8(?:$|\/)/i.test(url.pathname)) throw new Error("UNSUPPORTED_DOWNLOAD");
  return url;
}

/** Resolve once, pin the public IP for the socket, and revalidate every redirect. */
async function openSource(value: string, signal: AbortSignal, range?: string, redirects = 0, accept = "video/mp4,application/octet-stream;q=0.8"): Promise<IncomingMessage> {
  const url = validateDownloadUrl(value);
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = await lookup(hostname, { all: true });
  if (!addresses.length || addresses.some(a => !isPublicAddress(a.address))) throw new Error("INVALID_DOWNLOAD_HOST");
  const address = addresses[0];
  const upstream = await new Promise<IncomingMessage>((resolve, reject) => {
    const req = request(url, {
      signal,
      headers: { Accept: accept, "Accept-Encoding": "identity", ...(range ? { Range: range } : {}) },
      // Pin the checked DNS result; never allow a second DNS lookup at connect time.
      lookup: (_host, options, done) => {
        if (options.all) done(null, [address]);
        else done(null, address.address, address.family);
      },
    }, resolve);
    req.setTimeout(30000, () => req.destroy(new Error("DOWNLOAD_TIMEOUT")));
    req.on("error", reject);
    req.end();
  });
  if ([301, 302, 303, 307, 308].includes(upstream.statusCode || 0)) {
    const location = upstream.headers.location;
    upstream.destroy();
    if (!location || redirects >= 3) throw new Error("DOWNLOAD_REDIRECT_FAILED");
    return openSource(new URL(location, url).href, signal, range, redirects + 1, accept);
  }
  return upstream;
}

export async function downloadResponse(url: string, filename: string, signal: AbortSignal, range?: string) {
  if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) return Response.json({ ok: false, message: "Range unduhan tidak valid." }, { status: 400 });
  const upstream = await openSource(url, signal, range);
  const status = upstream.statusCode || 502;
  const contentType = String(upstream.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  if (![200, 206].includes(status) || !["video/mp4", "application/mp4", "application/octet-stream"].includes(contentType)) {
    upstream.destroy();
    return Response.json({ ok: false, message: "Sumber belum menyediakan file MP4 yang bisa diunduh. Coba lagi atau pilih episode lain." }, { status: status === 416 ? 416 : 502, headers: { "Cache-Control": "no-store" } });
  }
  const headers = new Headers({
    "Content-Type": "video/mp4",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  for (const key of ["content-length", "content-range", "accept-ranges"]) {
    const value = upstream.headers[key];
    if (typeof value === "string") headers.set(key, value);
  }
  return new Response(Readable.toWeb(upstream) as unknown as ReadableStream<Uint8Array>, { status, headers });
}

export async function coverDownloadResponse(url: string, title: string, signal: AbortSignal) {
  const upstream = await openSource(url, signal, undefined, 0, "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8");
  const contentType = String(upstream.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif",
    "image/gif": "gif", "image/heic": "heic", "image/heif": "heif",
  };
  const extension = extensions[contentType];
  if (upstream.statusCode !== 200 || !extension) {
    upstream.destroy();
    return Response.json({ ok: false, message: "Cover belum dapat diunduh atau format gambar belum didukung." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
  const name = title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9 -]/g, "").trim().replace(/\s+/g, "-").slice(0, 100) || "DramaMu";
  const headers = new Headers({
    "Content-Type": contentType,
    "Content-Disposition": `attachment; filename="${name}-Cover.${extension}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  const length = upstream.headers["content-length"];
  if (typeof length === "string") headers.set("Content-Length", length);
  return new Response(Readable.toWeb(upstream) as unknown as ReadableStream<Uint8Array>, { headers });
}
