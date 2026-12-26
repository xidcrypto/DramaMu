import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, getMedia } from "@/lib/db";
import { getVisitorId } from "@/lib/visitor";

export const dynamic = "force-dynamic";
const Body = z.object({ mediaKey: z.string().min(1) });

export async function GET() {
  const visitor = await getVisitorId();
  const rows = getDb().prepare(`
    SELECT m.* FROM favorites f JOIN media m ON m.key=f.media_key
    WHERE f.visitor_id=? AND m.hidden=0 ORDER BY f.created_at DESC LIMIT 100`).all(visitor);
  return NextResponse.json({ ok: true, items: rows, keys: (rows as { key: string }[]).map((r) => r.key) });
}

export async function POST(req: Request) {
  const visitor = await getVisitorId();
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ ok: false, message: "Data tidak valid." }, { status: 400 });
  if (!getMedia(p.data.mediaKey)) return NextResponse.json({ ok: false, message: "Judul belum tersimpan di katalog." }, { status: 404 });
  getDb().prepare("INSERT OR IGNORE INTO favorites(visitor_id,media_key,created_at) VALUES(?,?,?)")
    .run(visitor, p.data.mediaKey, Date.now());
  return NextResponse.json({ ok: true, favorite: true });
}

export async function DELETE(req: Request) {
  const visitor = await getVisitorId();
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ ok: false, message: "Data tidak valid." }, { status: 400 });
  getDb().prepare("DELETE FROM favorites WHERE visitor_id=? AND media_key=?").run(visitor, p.data.mediaKey);
  return NextResponse.json({ ok: true, favorite: false });
}
