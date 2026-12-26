import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { adminConfigured, audit, checkAdminCredentials, createAdminToken, verifyAdminToken } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!adminConfigured()) {
    return NextResponse.json({ ok: false, message: "Admin belum dikonfigurasi. Set ADMIN_PASSWORD dan ADMIN_SESSION_SECRET di server (.env.local), lalu restart." }, { status: 503 });
  }
  const body = (await req.json().catch(() => ({}))) as { username?: string; password?: string };
  if (checkAdminCredentials(body.username || "", body.password || "")) {
    const token = createAdminToken();
    (await cookies()).set("admin_session", token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 43200, secure: process.env.NODE_ENV === "production" && !!process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https") });
    audit("login_ok", body.username || "");
    return NextResponse.json({ ok: true });
  }
  audit("login_fail", body.username || "");
  return NextResponse.json({ ok: false, message: "Username atau password salah." }, { status: 401 });
}

export async function GET() {
  const token = (await cookies()).get("admin_session")?.value;
  return NextResponse.json({ ok: true, authed: verifyAdminToken(token), configured: adminConfigured() });
}

export async function DELETE() {
  (await cookies()).delete("admin_session");
  return NextResponse.json({ ok: true });
}
