import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Cover proxy: keeps hotlinked posters loading and caches briefly. HTTPS only. */
export async function GET(req: Request) {
  const target = new URL(req.url).searchParams.get("url") || "";
  let u: URL;
  try { u = new URL(target); } catch { return new NextResponse("bad url", { status: 400 }); }
  if (u.protocol !== "https:" && u.protocol !== "http:") return new NextResponse("bad url", { status: 400 });
  try {
    const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 (compatible; DramaMu/1.0)", Referer: "https://api.sansekai.my.id/" }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return new NextResponse("upstream", { status: 502 });
    const buf = await r.arrayBuffer();
    return new NextResponse(buf, {
      headers: {
        "Content-Type": r.headers.get("content-type") || "image/jpeg",
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch { return new NextResponse("upstream", { status: 502 }); }
}
