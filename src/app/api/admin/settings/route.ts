import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-guard";
import { audit, clearSetting, getSettings, setSettings } from "@/lib/db";
import { fetchSansekai, upstreamHealth, clearApiCache } from "@/lib/api-client";

export const dynamic = "force-dynamic";

const Body = z.object({
  baseUrl: z.string().url().optional(),
  apiKey: z.string().max(500).optional(),
  clearApiKey: z.boolean().optional(),
  xff: z.string().max(100).optional(),
  clearXff: z.boolean().optional(),
  clearBaseUrl: z.boolean().optional(),
});

export async function GET() {
  const deny = await requireAdmin(); if (deny) return deny;
  const s = getSettings();
  return NextResponse.json({
    ok: true,
    settings: { baseUrl: s.baseUrl, xff: s.xff, apiKeySet: Boolean(s.apiKey), apiKeyHint: s.apiKey ? `…${s.apiKey.slice(-4)}` : "" },
    health: upstreamHealth(),
  });
}

export async function PUT(req: Request) {
  const deny = await requireAdmin(); if (deny) return deny;
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ ok: false, message: "Data tidak valid." }, { status: 400 });
  const b = parsed.data;
  if (b.clearApiKey) { clearSetting("apiKey"); audit("settings_clear_api_key"); }
  if (b.clearXff) { clearSetting("xff"); audit("settings_clear_xff"); }
  if (b.clearBaseUrl) { clearSetting("baseUrl"); audit("settings_clear_base_url"); }
  setSettings({
    ...(b.baseUrl ? { baseUrl: b.baseUrl } : {}),
    ...(b.apiKey !== undefined && b.apiKey !== "" ? { apiKey: b.apiKey.trim() } : {}),
    ...(b.xff !== undefined ? { xff: b.xff.trim() } : {}),
  });
  audit("settings_update", b.baseUrl || "");
  clearApiCache();
  const s = getSettings();
  return NextResponse.json({ ok: true, settings: { baseUrl: s.baseUrl, xff: s.xff, apiKeySet: Boolean(s.apiKey), apiKeyHint: s.apiKey ? `…${s.apiKey.slice(-4)}` : "" } });
}

/** Test upstream connection without serving catalog data. */
export async function POST() {
  const deny = await requireAdmin(); if (deny) return deny;
  const r = await fetchSansekai("dramabox/trending", {});
  audit("test_connection", r.ok ? "ok" : r.code);
  if (!r.ok) return NextResponse.json({ ok: false, code: r.code, message: r.message, health: upstreamHealth() }, { status: r.status });
  const n = Array.isArray(r.data) ? r.data.length : null;
  return NextResponse.json({ ok: true, message: `Terhubung (cache: ${r.cache}${n !== null ? `, ${n} item` : ""}).`, health: upstreamHealth() });
}
