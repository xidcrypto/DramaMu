import { requireAdmin } from "@/lib/admin-guard";
import { getMedia } from "@/lib/db";
import { coverDownloadResponse } from "@/lib/download-stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const deny = await requireAdmin(); if (deny) return deny;
  const key = new URL(req.url).searchParams.get("key") || "";
  if (!key || key.length > 500) return Response.json({ ok: false, message: "Parameter key diperlukan." }, { status: 400 });
  const row = getMedia(key);
  if (!row?.cover) return Response.json({ ok: false, message: "Cover judul ini belum tersedia." }, { status: 404 });
  try {
    return await coverDownloadResponse(row.cover, row.title, req.signal);
  } catch {
    return Response.json({ ok: false, message: "Gagal mengunduh cover dari sumber. Coba lagi beberapa saat lagi." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
