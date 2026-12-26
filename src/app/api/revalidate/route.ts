import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { clearApiCache } from "@/lib/api-client";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const secret = process.env.REVALIDATE_SECRET || "";
  const token = new URL(req.url).searchParams.get("token") || req.headers.get("x-revalidate-token") || "";
  if (!secret || token !== secret) return NextResponse.json({ ok: false, message: "Token tidak valid." }, { status: 401 });
  clearApiCache();
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}
