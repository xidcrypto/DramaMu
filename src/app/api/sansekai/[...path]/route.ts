import { NextResponse } from "next/server";
import { fetchSansekai } from "@/lib/api-client";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const url = new URL(req.url);
  const params: Record<string, string> = {};
  url.searchParams.forEach((v, k) => { params[k] = v; });
  const r = await fetchSansekai(path.join("/"), params);
  if (!r.ok) {
    return NextResponse.json(
      { ok: false, code: r.code, message: r.message, status: r.status },
      { status: r.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(r.data, {
    headers: {
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600",
      "X-Cache": r.cache,
    },
  });
}
