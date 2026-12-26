import { NextResponse } from "next/server";
import { getMediaBySlug, rowToItem } from "@/lib/db";
import { getDetail, resolveStream, StreamError } from "@/lib/providers";
import type { Provider } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const provider = url.searchParams.get("provider") as Provider | null;
  const slug = url.searchParams.get("slug") || "";
  const epNumber = Number(url.searchParams.get("episode") || 1);
  if (!provider || !slug || !epNumber) return NextResponse.json({ ok: false, code: "BAD_REQUEST", message: "Parameter tidak lengkap." }, { status: 400 });
  const row = getMediaBySlug(slug);
  const item = row ? rowToItem(row) : null;
  if (!item) return NextResponse.json({ ok: false, code: "NOT_FOUND", message: "Judul tidak ditemukan." }, { status: 404 });
  try {
    const detail = await getDetail(provider, item.id, item);
    const ep = detail?.episodes.find((e) => e.number === epNumber) ?? { number: epNumber, title: `Episode ${epNumber}` };
    const stream = await resolveStream(provider, detail ?? item, ep);
    return NextResponse.json({ ok: true, stream }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof StreamError) return NextResponse.json({ ok: false, code: e.code, message: e.message }, { status: e.status });
    return NextResponse.json({ ok: false, code: "UPSTREAM_ERROR", message: "Gagal memuat stream." }, { status: 502 });
  }
}
