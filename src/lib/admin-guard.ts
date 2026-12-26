import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { verifyAdminToken } from "./db";

export async function requireAdmin(): Promise<NextResponse | null> {
  const token = (await cookies()).get("admin_session")?.value;
  if (verifyAdminToken(token)) return null;
  return NextResponse.json({ ok: false, code: "UNAUTHORIZED", message: "Sesi admin tidak valid. Login ulang di /admin." }, { status: 401 });
}
