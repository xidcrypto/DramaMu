import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, getMedia } from "@/lib/db";
import { getVisitorId } from "@/lib/visitor";

export const dynamic = "force-dynamic";
const Body = z.object({
  mediaKey: z.string().min(1), episode: z.number().int().min(1),
  progressSec: z.number().min(0).optional(), durationSec: z.number().min(0).optional(),
});

export async function GET() {
  const visitor = await getVisitorId();
  const rows = getDb().prepare(`
    SELECT h.*, m.title, m.cover, m.slug, m.provider FROM watch_history h
    JOIN media m ON m.key=h.media_key WHERE h.visitor_id=? AND m.hidden=0 ORDER BY h.updated_at DESC LIMIT 50`)
    .all(visitor);
  return NextResponse.json({ ok: true, items: rows });
}

export async function POST(req: Request) {
  const visitor = await getVisitorId();
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ ok: false, message: "Data riwayat tidak valid." }, { status: 400 });
  if (!getMedia(p.data.mediaKey)) return NextResponse.json({ ok: false, message: "Judul belum tersimpan di katalog." }, { status: 404 });
  const { progressSec = 0, durationSec = 0 } = p.data;
  const completed = durationSec > 0 && progressSec / durationSec > 0.9 ? 1 : 0;
  getDb().prepare(`
    INSERT INTO watch_history(visitor_id,media_key,episode,progress_sec,duration_sec,completed,updated_at)
    VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(visitor_id,media_key,episode) DO UPDATE SET
      progress_sec=excluded.progress_sec,duration_sec=excluded.duration_sec,completed=excluded.completed,updated_at=excluded.updated_at`)
    .run(visitor, p.data.mediaKey, p.data.episode, progressSec, durationSec, completed, Date.now());
  return NextResponse.json({ ok: true });
}
