import { requireAdmin } from "@/lib/admin-guard";
import { getMedia, rowToItem } from "@/lib/db";
import { getDetail } from "@/lib/providers";
import { DOWNLOAD_PROVIDERS } from "@/lib/download-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const deny = await requireAdmin(); if (deny) return deny;
  const key = new URL(req.url).searchParams.get("key") || "";
  const row = getMedia(key);
  if (!row || row.category === "komik") return Response.json({ ok: false, message: "Judul video tidak ditemukan." }, { status: 404 });
  try {
    const item = rowToItem(row);
    const detail = await getDetail(item.provider, item.id, item);
    if (!detail) return Response.json({ ok: false, message: "Detail episode belum tersedia." }, { status: 404 });
    return Response.json({ ok: true, detail: {
      key, title: detail.title, provider: detail.provider, cover: detail.cover, description: detail.description,
      episodeCount: detail.episodes.length, streamRequiresKey: detail.streamRequiresKey,
      downloadSupported: DOWNLOAD_PROVIDERS.has(detail.provider),
      episodes: detail.episodes.map(ep => ({ number: ep.number, title: ep.title, id: ep.id, locked: ep.locked || false })),
    } }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ ok: false, message: "Gagal memuat detail episode dari sumber." }, { status: 502 });
  }
}
