import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-guard";
import { audit, deleteMedia, getDb, listMedia, mediaStats, rowToItem, setMediaFeatured, setMediaHidden } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const deny = await requireAdmin(); if (deny) return deny;
  const url = new URL(req.url);
  const format = url.searchParams.get("download");
  const rows = listMedia({
    provider: url.searchParams.get("provider") || undefined,
    category: url.searchParams.get("category") || undefined,
    q: url.searchParams.get("q") || undefined,
    hidden: url.searchParams.get("hidden") === "1" ? true : url.searchParams.get("hidden") === "0" ? false : undefined,
    limit: Math.min(Number(url.searchParams.get("limit") || 200), 1000),
    offset: Number(url.searchParams.get("offset") || 0),
    order: url.searchParams.get("order") || undefined,
  });
  if (format === "json") {
    audit("download_media_json", `${rows.length} rows`);
    return new NextResponse(JSON.stringify(rows.map(rowToItem), null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="sansekai-media.json"' },
    });
  }
  if (format === "csv") {
    audit("download_media_csv", `${rows.length} rows`);
    const esc = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const csv = ["provider,id,title,category,cover,episode_count,views,hidden,featured,slug",
      ...rows.map((r) => [r.provider, r.external_id, r.title, r.category, r.cover, r.episode_count ?? "", r.views, r.hidden, r.featured, r.slug].map(esc).join(","))].join("\n");
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="sansekai-media.csv"' } });
  }
  return NextResponse.json({ ok: true, stats: mediaStats(), items: rows });
}

const Patch = z.object({
  key: z.string().min(1),
  hidden: z.boolean().optional(),
  featured: z.boolean().optional(),
  delete: z.boolean().optional(),
});
export async function PATCH(req: Request) {
  const deny = await requireAdmin(); if (deny) return deny;
  const p = Patch.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ ok: false, message: "Data tidak valid." }, { status: 400 });
  const { key } = p.data;
  if (p.data.delete) { deleteMedia(key); audit("media_delete", key); }
  else {
    if (p.data.hidden !== undefined) { setMediaHidden(key, p.data.hidden); audit(p.data.hidden ? "media_hide" : "media_unhide", key); }
    if (p.data.featured !== undefined) { setMediaFeatured(key, p.data.featured); audit(p.data.featured ? "media_feature" : "media_unfeature", key); }
  }
  return NextResponse.json({ ok: true, stats: mediaStats() });
}

export async function DELETE(req: Request) {
  const deny = await requireAdmin(); if (deny) return deny;
  const key = new URL(req.url).searchParams.get("key") || "";
  const onlyHidden = new URL(req.url).searchParams.get("onlyHidden") === "1";
  if (!key && !onlyHidden) return NextResponse.json({ ok: false, message: "Parameter key diperlukan." }, { status: 400 });
  const db = getDb();
  if (onlyHidden) { const r = db.prepare("DELETE FROM media WHERE hidden=1").run(); audit("media_delete_hidden", String(r.changes)); return NextResponse.json({ ok: true, deleted: r.changes, stats: mediaStats() }); }
  deleteMedia(key); audit("media_delete", key);
  return NextResponse.json({ ok: true, stats: mediaStats() });
}
