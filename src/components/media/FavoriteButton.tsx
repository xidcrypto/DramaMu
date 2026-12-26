"use client";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";

export function FavoriteButton({ mediaKey, title }: { mediaKey: string; title: string }) {
  const [fav, setFav] = useState(false);
  useEffect(() => {
    fetch("/api/favorites").then((r) => r.json()).then((j: { keys?: string[] }) => { setFav(Boolean(j.keys?.includes(mediaKey))); }).catch(() => {});
  }, [mediaKey]);
  async function toggle() {
    const next = !fav; setFav(next);
    try {
      if (next) await fetch("/api/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mediaKey }) });
      else await fetch("/api/favorites", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mediaKey }) });
    } catch { setFav(!next); }
  }
  return (
    <button onClick={toggle} aria-pressed={fav} aria-label={`${fav ? "Hapus dari" : "Tambah ke"} favorit ${title}`}
      className="flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 font-semibold hover:bg-white/10">
      <Heart className={`h-5 w-5 ${fav ? "fill-[#e50914] text-[#e50914]" : ""}`} aria-hidden /> {fav ? "Favorit" : "Favoritkan"}
    </button>
  );
}
