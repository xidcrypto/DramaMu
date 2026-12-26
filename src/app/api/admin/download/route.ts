import { z } from "zod";
import { requireAdmin } from "@/lib/admin-guard";
import { audit, getMedia, rowToItem } from "@/lib/db";
import { getDetail, resolveStream, StreamError } from "@/lib/providers";
import { DOWNLOAD_PROVIDERS, downloadFilename } from "@/lib/download-policy";
import { downloadResponse, validateDownloadUrl } from "@/lib/download-stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const Query = z.object({ key: z.string().min(1).max(500), episode: z.coerce.number().int().min(1), info: z.enum(["0", "1"]).optional() });
const fail = (message: string, status = 400) => Response.json({ ok: false, message }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  const deny = await requireAdmin(); if (deny) return deny;
  const parsed = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return fail("Parameter key dan nomor episode yang valid diperlukan.");
  const { key, episode, info } = parsed.data;
  const row = getMedia(key);
  if (!row || row.category === "komik") return fail("Judul video tidak ditemukan.", 404);
  if (!DOWNLOAD_PROVIDERS.has(row.provider)) return fail("Download MP4 langsung belum tersedia untuk provider ini.", 422);
  try {
    const item = rowToItem(row);
    const detail = await getDetail(item.provider, item.id, item);
    const selected = detail?.episodes.find(ep => ep.number === episode);
    if (!detail || !selected) return fail("Episode tidak ditemukan dalam daftar judul ini.", 404);
    if (selected.locked) return fail("Episode ini belum tersedia untuk diunduh.", 403);
    const stream = await resolveStream(item.provider, detail, selected);
    if (stream.type !== "mp4" || stream.decryptFrom || stream.headers) return fail("Episode ini tidak menyediakan file MP4 langsung. Format streaming ini belum didukung untuk download.", 422);
    validateDownloadUrl(stream.url);
    const filename = downloadFilename(item.title, episode);
    if (info === "1") return Response.json({ ok: true, filename, episode, title: selected.title, type: "mp4" }, { headers: { "Cache-Control": "no-store" } });
    const response = await downloadResponse(stream.url, filename, req.signal, req.headers.get("range") || undefined);
    if (response.ok) audit("download_episode_started", `${key} episode ${episode}`);
    return response;
  } catch (e) {
    if (e instanceof StreamError) return fail(e.message, e.status);
    return fail("File episode belum dapat diunduh dari sumber. Coba ulang beberapa saat lagi.", 502);
  }
}
