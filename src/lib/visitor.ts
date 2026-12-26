import "server-only";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";

export async function getVisitorId(): Promise<string> {
  const store = await cookies();
  let id = store.get("visitor_id")?.value;
  if (!id) {
    id = randomUUID();
    store.set("visitor_id", id, { httpOnly: true, sameSite: "lax", maxAge: 31536000, path: "/" });
  }
  return id;
}
export function isAdminRequest(req: Request) {
  // dynamic import avoided: verify via db helpers passed in routes instead
  void req; return false;
}
