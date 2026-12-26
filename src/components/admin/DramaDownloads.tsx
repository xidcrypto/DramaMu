"use client";

import { useEffect, useState } from "react";
import { Download, Film, Loader2, LockKeyhole, Search } from "lucide-react";

interface Title { key: string; title: string; provider: string; episode_count: number | null; }
interface Detail {
  key: string; title: string; provider: string; description: string; cover: string; episodeCount: number;
  streamRequiresKey: boolean; downloadSupported: boolean;
  episodes: { number: number; title: string; id?: string; locked: boolean }[];
}
const field = "min-h-11 w-full rounded-xl border border-white/10 bg-zinc-950 px-4 text-sm text-white";

export function DramaDownloads() {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Title[]>([]);
  const [key, setKey] = useState("");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [episodeQuery, setEpisodeQuery] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true); setError("");
      try {
        const qs = new URLSearchParams({ category: "drama", q: query, limit: "100" });
        const response = await fetch(`/api/admin/media?${qs}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Gagal memuat katalog.");
        setItems(data.items || []);
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Gagal memuat katalog.");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    async function load() {
      setDetail(null); setError(""); setEpisodeQuery("");
      try {
        const response = await fetch(`/api/admin/episodes?${new URLSearchParams({ key })}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Gagal memuat episode.");
        setDetail(data.detail);
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Gagal memuat episode.");
      }
    }
    void load();
    return () => controller.abort();
  }, [key]);

  const episodes = detail?.episodes.filter(ep => `${ep.number} ${ep.title}`.toLowerCase().includes(episodeQuery.toLowerCase())) || [];

  return (
    <section className="mt-8 space-y-6">
      <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">Cari drama dari katalog tersimpan, buka detail episode, lalu unduh file MP4 per episode. Unduhan dibuka di tab baru agar dashboard tetap tersedia jika sumber mengembalikan pesan kesalahan.</p>
      <div className="glass rounded-2xl p-5 space-y-4">
        <label className="block text-sm text-zinc-300"><span className="mb-2 flex items-center gap-2"><Search size={16} /> Cari judul drama</span>
          <input className={field} value={query} onChange={e => setQuery(e.target.value)} placeholder="Ketik judul…" />
        </label>
        <label className="block text-sm text-zinc-300"><span className="mb-2 block">Pilih drama {loading && "· Memuat…"}</span>
          <select className={field} value={key} onChange={e => { setKey(e.target.value); setDetail(null); setError(""); }}>
            <option value="">Pilih judul untuk melihat episode</option>
            {key && !items.some(item => item.key === key) && <option value={key}>{detail?.title || key}</option>}
            {items.map(item => <option key={item.key} value={item.key}>{item.title} · {item.provider}{item.episode_count ? ` · ${item.episode_count} episode` : ""}</option>)}
          </select>
        </label>
        {!loading && !items.length && <p className="text-sm text-zinc-500">Belum ada judul yang cocok. Coba kata lain atau hangatkan katalog melalui menu Cache &amp; Data.</p>}
        <p className="text-xs text-zinc-500">Menampilkan maksimal 100 judul. Gunakan pencarian untuk mempersempit hasil.</p>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-200">{error}</p>}
      {key && !detail && !error && <p role="status" className="flex items-center gap-2 text-sm text-zinc-400"><Loader2 className="animate-spin" size={18} /> Memuat detail episode…</p>}
      {detail && <div className="glass rounded-2xl p-5 sm:p-6">
        <div className="flex items-start gap-3"><Film className="mt-1 shrink-0 text-red-500" /><div className="min-w-0"><h2 className="text-xl font-semibold text-white">{detail.title}</h2><p className="mt-1 text-sm text-zinc-400">{detail.provider} · {detail.episodeCount} episode{detail.streamRequiresKey ? " · Memerlukan API key" : ""}</p></div></div>
        {detail.description && <p className="mt-4 max-h-40 overflow-auto text-sm leading-relaxed text-zinc-400">{detail.description}</p>}
        {detail.cover ? <a href={`/api/admin/cover?${new URLSearchParams({ key: detail.key })}`} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-white hover:bg-white/10"><Download size={16} /> Download Cover<span className="sr-only"> (tab baru)</span></a> : <p className="mt-4 text-sm text-zinc-500">Cover belum tersedia.</p>}
        {!detail.downloadSupported && <p className="mt-4 text-sm text-amber-200">Download MP4 langsung belum tersedia untuk provider ini.</p>}
        <label className="mt-6 block text-sm text-zinc-300">Cari nomor atau judul episode<input className={`${field} mt-2`} value={episodeQuery} onChange={e => setEpisodeQuery(e.target.value)} placeholder="Contoh: 12" /></label>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {episodes.map((ep, index) => <li key={`${ep.number}-${index}`} className="min-w-0 rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Episode {ep.number}</p><h3 className="mt-1 truncate font-medium text-white" title={ep.title}>{ep.title || `Episode ${ep.number}`}</h3>
            {ep.id && <p className="mt-1 truncate text-xs text-zinc-500" title={ep.id}>ID: {ep.id}</p>}
            {ep.locked ? <p className="mt-4 flex min-h-11 items-center gap-2 text-sm text-amber-200"><LockKeyhole size={16} /> Belum tersedia</p> : detail.downloadSupported ? <a href={`/api/admin/download?${new URLSearchParams({ key: detail.key, episode: String(ep.number) })}`} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-500"><Download size={16} /> Download MP4<span className="sr-only"> episode {ep.number} (tab baru)</span></a> : <p className="mt-4 text-sm text-zinc-500">Download belum didukung</p>}
          </li>)}
        </ul>
        {!episodes.length && <p className="py-6 text-sm text-zinc-500">Tidak ada episode yang cocok atau daftar episode belum tersedia.</p>}
        <p className="mt-5 text-xs leading-relaxed text-zinc-500">Ketersediaan file diperiksa saat mengunduh. Sumber harus menyediakan MP4 langsung; playlist HLS belum didukung.</p>
      </div>}
    </section>
  );
}
