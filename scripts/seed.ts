// Warm homepage cache (pacing handled by api-client rate limiter).
// Run: npx tsx scripts/seed.ts  (or POST /api/admin/cache with admin session)
import { fetchCatalog } from "../src/lib/providers";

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
let total = 0;
for (const [p, path, params] of jobs) {
  const items = await fetchCatalog(p, path, params);
  total += items.length;
  console.log(p, items.length);
}
console.log("total", total);
