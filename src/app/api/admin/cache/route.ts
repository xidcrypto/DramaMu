import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { audit, getDb } from "@/lib/db";
import { clearApiCache } from "@/lib/api-client";
import { fetchCatalog } from "@/lib/providers";

export const dynamic = "force-dynamic";

export async function DELETE() {
  const deny = await requireAdmin(); if (deny) return deny;
  clearApiCache(); audit("cache_clear");
  return NextResponse.json({ ok: true });
}

export async function POST() {
  const deny = await requireAdmin(); if (deny) return deny;
  // Warm the homepage cache with a small, paced set of endpoints.
  const jobs: [Parameters<typeof fetchCatalog>[0], string, Record<string, string>][] = [
    ["dramabox", "/dramabox/trending", {}],
    ["pinedrama", "/pinedrama/foryou", {}],
    ["shortmax", "/shortmax/foryou", { page: "1" }],
    ["melolo", "/melolo/trending", {}],
    ["mydrama", "/mydrama/populer", {}],
    ["flickreels", "/flickreels/foryou", { page: "1" }],
    ["anime", "/anime/get-latest", {}],
    ["komik", "/komik/get-popular", { page: "1" }],
  ];
  let warmed = 0;
  for (const [p, path, params] of jobs) { const items = await fetchCatalog(p, path, params); warmed += items.length; }
  const n = (getDb().prepare("SELECT COUNT(*) n FROM api_cache").get() as { n: number }).n;
  audit("cache_warm", `${warmed} items`);
  return NextResponse.json({ ok: true, warmed, cacheEntries: n });
}
