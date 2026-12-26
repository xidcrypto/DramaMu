export const DOWNLOAD_PROVIDERS = new Set([
  "pinedrama", "reelshort", "shortmax", "netshort", "melolo", "mydrama", "flickreels", "anime",
]);

export function downloadFilename(title: string, episode: number) {
  const name = title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 -]/g, "").trim().replace(/\s+/g, "-").slice(0, 100) || "DramaMu";
  return `${name}-Episode-${String(episode).padStart(2, "0")}.mp4`;
}
