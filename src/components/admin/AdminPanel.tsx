"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity, Database, Download, Eye, EyeOff, Film, KeyRound, LayoutDashboard,
  Loader2, LogOut, Play, PlugZap, RefreshCw, Server, ShieldCheck, Star, Trash2, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DramaDownloads } from "./DramaDownloads";

interface MediaRow {
  key: string; provider: string; category: string; external_id: string; slug: string; title: string;
  cover: string; episode_count: number | null; hidden: number; featured: number; views: number; updated_at: number;
}
interface Stats { total: number; hidden: number; featured: number; views: number; favorites: number; history: number; cacheEntries: number; providers: { provider: string; n: number }[]; }
interface Settings { baseUrl: string; xff: string; apiKeySet: boolean; apiKeyHint: string; }

const PROVIDERS = ["pinedrama", "dramabox", "reelshort", "shortmax", "goodshort", "netshort", "melolo", "mydrama", "flickreels", "freereels", "anime", "komik"];
const SECTIONS = [
  { id: "ringkasan", label: "Ringkasan", icon: LayoutDashboard },
  { id: "koneksi", label: "Koneksi API", icon: PlugZap },
  { id: "konten", label: "Kelola Konten", icon: Film },
  { id: "download", label: "Download Drama", icon: Download },
  { id: "sistem", label: "Cache & Data", icon: Database },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

export function AdminPanel() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [configured, setConfigured] = useState(true);
  const [user, setUser] = useState("admin"); const [pass, setPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loginErr, setLoginErr] = useState("");
  const [settings, setSettings] = useState<Settings | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [items, setItems] = useState<MediaRow[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [section, setSection] = useState<SectionId>("ringkasan");
  const [form, setForm] = useState({ baseUrl: "", apiKey: "", xff: "" });
  const [showKey, setShowKey] = useState(false);
  const [filter, setFilter] = useState({ provider: "", q: "", hidden: "", order: "" });
  const [selected, setSelected] = useState<string[]>([]);
  const toggleSelect = (key: string) => setSelected((prev) => prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]);
  const toggleSelectAll = () => setSelected((prev) => prev.length === items.length ? [] : items.map((i) => i.key));
  async function bulkApply(body: Record<string, unknown>, label: string) {
    if (!selected.length) return;
    setBusy("bulk"); let ok = 0;
    for (const key of selected) {
      const r = await fetch("/api/admin/media", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, ...body }) });
      if (r.ok) ok++;
    }
    setBusy(""); setSelected([]); setMsg(`${label} (${ok}/${selected.length} judul berhasil).`); void loadMedia();
  }

  const loadSettings = useCallback(async () => {
    const r = await fetch("/api/admin/settings"); const j = await r.json().catch(() => ({}));
    if (j.settings) { setSettings(j.settings); setForm((f) => ({ ...f, baseUrl: j.settings.baseUrl, xff: j.settings.xff || "" })); }
  }, []);
  const loadMedia = useCallback(async () => {
    const qs = new URLSearchParams({ limit: "200" });
    if (filter.provider) qs.set("provider", filter.provider);
    if (filter.q) qs.set("q", filter.q);
    if (filter.hidden) qs.set("hidden", filter.hidden);
    if (filter.order) qs.set("order", filter.order);
    const r = await fetch(`/api/admin/media?${qs}`); const j = await r.json().catch(() => ({}));
    if (j.items) setItems(j.items);
    if (j.stats) setStats(j.stats);
  }, [filter]);

  useEffect(() => {
    fetch("/api/admin/auth").then((r) => r.json()).then((j) => { setAuthed(Boolean(j.authed)); setConfigured(j.configured !== false); }).catch(() => setAuthed(false));
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load admin data after auth resolves
  useEffect(() => { if (authed) { void loadSettings(); void loadMedia(); } }, [authed, loadSettings, loadMedia]);

  async function login(e: React.FormEvent) {
    e.preventDefault(); setLoginErr(""); setBusy("login");
    const r = await fetch("/api/admin/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: user, password: pass }) });
    const j = await r.json().catch(() => ({}));
    setBusy("");
    if (r.ok && j.ok) setAuthed(true); else setLoginErr(j.message || "Login gagal.");
  }
  async function logout() { await fetch("/api/admin/auth", { method: "DELETE" }); setAuthed(false); }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault(); setBusy("save"); setMsg("");
    const r = await fetch("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ baseUrl: form.baseUrl || undefined, apiKey: form.apiKey || undefined, xff: form.xff }) });
    const j = await r.json().catch(() => ({}));
    setBusy("");
    if (r.ok) { setSettings(j.settings); setForm((f) => ({ ...f, apiKey: "" })); setMsg("Pengaturan tersimpan. Cache API dibersihkan."); void loadMedia(); }
    else setMsg(j.message || "Gagal menyimpan.");
  }
  async function testConnection() {
    setBusy("test"); setMsg("");
    const r = await fetch("/api/admin/settings", { method: "POST" }); const j = await r.json().catch(() => ({}));
    setBusy(""); setMsg(r.ok ? `Terhubung — ${j.message}` : `Tidak terhubung: ${j.message || "periksa koneksi."}`);
  }
  async function patch(key: string, body: Record<string, unknown>, label: string) {
    setBusy(key);
    const r = await fetch("/api/admin/media", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, ...body }) });
    const j = await r.json().catch(() => ({}));
    setBusy(""); if (j.stats) setStats(j.stats);
    setMsg(r.ok ? label : j.message || "Gagal.");
    if (r.ok) void loadMedia();
  }
  async function refreshCache() {
    setBusy("warm"); setMsg("");
    const r = await fetch("/api/admin/cache", { method: "POST" }); const j = await r.json().catch(() => ({}));
    setBusy(""); setMsg(r.ok ? `Cache dihangatkan: ${j.warmed} judul (${j.cacheEntries} entri).` : j.message || "Gagal."); void loadMedia();
  }
  async function clearCache() {
    setBusy("clear"); await fetch("/api/admin/cache", { method: "DELETE" }); setBusy(""); setMsg("Cache API dibersihkan."); void loadMedia();
  }
  function download(format: "json" | "csv") {
    const qs = new URLSearchParams({ download: format, limit: "1000" });
    if (filter.provider) qs.set("provider", filter.provider);
    if (filter.q) qs.set("q", filter.q);
    if (filter.hidden) qs.set("hidden", filter.hidden);
    const a = document.createElement("a"); a.href = `/api/admin/media?${qs}`; a.download = ""; document.body.appendChild(a); a.click(); a.remove();
  }
  const detailHref = (r: MediaRow) => r.provider === "anime" ? `/anime/${r.slug}` : r.provider === "komik" ? `/komik/${r.slug}` : `/drama/${r.provider}/${r.slug}`;

  if (authed === null) return <p className="p-10 text-sm text-zinc-500">Memuat ruang kendali…</p>;

  /* ---------------- LOGIN (premium split screen) ---------------- */
  if (!authed) {
    return (
      <main className="grid min-h-[100dvh] lg:grid-cols-[1.15fr_1fr]">
        <section className="relative hidden overflow-hidden border-r border-white/[0.07] lg:flex lg:flex-col lg:justify-end lg:p-14" aria-hidden>
          <div className="absolute inset-0 bg-[radial-gradient(700px_420px_at_20%_10%,rgba(229,9,20,0.16),transparent_60%)]" />
          <div className="relative">
            <p className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-400">
              <span className="h-px w-10 bg-[#e50914]" /> DramaMu
            </p>
            <h1 className="font-display mt-6 text-6xl font-semibold leading-[1.02] tracking-tight text-white">
              Ruang<br />Kendali<span className="text-[#e50914]">.</span>
            </h1>
            <p className="mt-6 max-w-md text-[15px] leading-relaxed text-zinc-400">
              Pusat komando DramaMu — mengatur koneksi API, kurasi katalog dari dua belas provider,
              dan memastikan setiap judul tampil sebagaimana mestinya.
            </p>
            <dl className="mt-12 flex gap-10 border-t border-white/[0.08] pt-8">
              {[["12", "Provider"], ["81", "Endpoint"], ["24/7", "Terhubung"]].map(([v, l]) => (
                <div key={l}><dt className="sr-only">{l}</dt><dd className="font-display text-3xl text-white">{v}</dd><dd className="mt-1 text-[10px] font-bold uppercase tracking-[0.24em] text-zinc-500">{l}</dd></div>
              ))}
            </dl>
          </div>
        </section>

        <section className="flex items-center justify-center px-5 py-14">
          <div className="w-full max-w-md">
            <div className="flex items-center gap-3 lg:hidden">
              <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#e50914]"><Play className="ml-0.5 h-4 w-4 fill-white text-white" aria-hidden /></span>
              <span className="text-sm font-extrabold tracking-[0.28em]">DRAMA<span className="text-[#e50914]">MU</span></span>
            </div>
            <h2 className="font-display mt-6 text-3xl font-semibold tracking-tight text-white lg:mt-0">Masuk sebagai <span className="text-gradient">pengelola</span></h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-500">Area terbatas. Sesi dilindungi cookie httpOnly dan kedaluwarsa otomatis.</p>

            {!configured && (
              <p role="alert" className="mt-6 rounded-2xl border border-amber-400/30 bg-amber-400/[0.07] p-4 text-sm leading-relaxed text-amber-200">
                Panel belum dikonfigurasi: set <code className="rounded bg-black/40 px-1.5 py-0.5 text-xs">ADMIN_PASSWORD</code> dan <code className="rounded bg-black/40 px-1.5 py-0.5 text-xs">ADMIN_SESSION_SECRET</code> di <code className="rounded bg-black/40 px-1.5 py-0.5 text-xs">.env.local</code>, lalu restart layanan.
              </p>
            )}

            <form onSubmit={login} className="glass-deep mt-8 rounded-3xl p-6 sm:p-7">
              <label className="block text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400">Username
                <input value={user} onChange={(e) => setUser(e.target.value)} autoComplete="username"
                  className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/40 px-4 text-[15px] text-white outline-none transition focus:border-[#e50914]/70 focus:ring-2 focus:ring-[#e50914]/20" />
              </label>
              <label className="mt-5 block text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400">Kata Sandi
                <span className="relative mt-2 block">
                  <input type={showPass ? "text" : "password"} value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password"
                    className="h-12 w-full rounded-xl border border-white/10 bg-black/40 pl-4 pr-12 text-[15px] text-white outline-none transition focus:border-[#e50914]/70 focus:ring-2 focus:ring-[#e50914]/20" />
                  <button type="button" onClick={() => setShowPass((v) => !v)} aria-label={showPass ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-500 transition hover:text-white">
                    {showPass ? <EyeOff className="h-[18px] w-[18px]" aria-hidden /> : <Eye className="h-[18px] w-[18px]" aria-hidden />}
                  </button>
                </span>
              </label>
              {loginErr && <p role="alert" className="mt-4 rounded-xl border border-[#e50914]/40 bg-[#e50914]/10 px-4 py-3 text-sm text-red-200">{loginErr}</p>}
              <button disabled={busy === "login" || !configured}
                className="btn-primary mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold tracking-wide text-white disabled:cursor-not-allowed disabled:opacity-40">
                {busy === "login" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <KeyRound className="h-4 w-4" aria-hidden />}
                Masuk ke Ruang Kendali
              </button>
              <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-zinc-600">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Percobaan login tidak sah tercatat di audit log.
              </p>
            </form>
          </div>
        </section>
      </main>
    );
  }

  /* ---------------- DASHBOARD ---------------- */
  const statCards = [
    { label: "Total Judul", value: stats?.total, icon: Film, hint: `${stats?.providers?.length ?? 0} provider terdata` },
    { label: "Kali Ditonton", value: stats?.views, icon: Eye, hint: "dari semua episode" },
    { label: "Entri Cache", value: stats?.cacheEntries, icon: Database, hint: "respons API tersimpan" },
    { label: "Tersembunyi", value: stats?.hidden, icon: EyeOff, hint: "tidak tampil ke publik" },
  ];
  const today = new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-[1500px]">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-[100dvh] w-[288px] shrink-0 flex-col border-r border-white/[0.07] bg-[#0c0c0f] px-6 py-8 lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e50914]"><Play className="ml-0.5 h-[18px] w-[18px] fill-white text-white" aria-hidden /></span>
          <span className="leading-tight">
            <span className="block text-[13px] font-extrabold tracking-[0.26em]">DRAMA<span className="text-[#e50914]">MU</span></span>
            <span className="mt-0.5 block text-[9px] font-bold uppercase tracking-[0.34em] text-zinc-500">Ruang Kendali</span>
          </span>
        </div>

        <nav aria-label="Bagian panel" className="mt-12 space-y-1.5">
          {SECTIONS.map((s) => {
            const Icon = s.icon; const active = section === s.id;
            return (
              <button key={s.id} onClick={() => setSection(s.id)} aria-current={active ? "page" : undefined}
                className={cn("flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all",
                  active ? "bg-white/[0.06] text-white shadow-[inset_2px_0_0_#e50914]" : "text-zinc-500 hover:bg-white/[0.03] hover:text-zinc-200")}>
                <Icon className={cn("h-[18px] w-[18px]", active && "text-[#e50914]")} aria-hidden />{s.label}
                {s.id === "konten" && stats ? <span className="ml-auto rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-bold text-zinc-300">{stats.total}</span> : null}
                {s.id === "koneksi" && settings ? <span className={cn("ml-auto h-2 w-2 rounded-full", settings.apiKeySet ? "bg-emerald-400" : "bg-amber-400")} aria-label={settings.apiKeySet ? "API key terpasang" : "API key belum dipasang"} /> : null}
                {s.id === "sistem" && stats ? <span className="ml-auto rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] font-bold text-zinc-300">{stats.cacheEntries}</span> : null}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500"><span>Cache API</span><span className="text-zinc-300">{stats?.cacheEntries ?? 0} entri</span></div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full rounded-full bg-[#e50914] transition-all duration-500" style={{ width: `${Math.min(100, (stats?.cacheEntries ?? 0) / 2)}%` }} /></div>
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-600">Respons katalog yang tersimpan di SQLite agar situs tetap cepat.</p>
        </div>
        <div className="mt-3">
          <div className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
            <span className="font-display flex h-10 w-10 items-center justify-center rounded-full bg-[#e50914]/15 text-base italic text-[#f26d6d]">A</span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-white">Administrator</span>
              <span className="block text-xs text-zinc-500">Sesi aktif · terenkripsi</span>
            </span>
            <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-emerald-400" aria-hidden />
          </div>
          <button onClick={logout} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-zinc-400 transition hover:border-[#e50914]/50 hover:text-white">
            <LogOut className="h-4 w-4" aria-hidden /> Keluar
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        {/* Mobile topbar */}
        <div className="mb-6 flex items-center gap-3 lg:hidden">
          <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#e50914]"><Play className="ml-0.5 h-4 w-4 fill-white text-white" aria-hidden /></span>
          <div className="leading-tight">
            <p className="text-[13px] font-extrabold tracking-[0.24em]">DRAMA<span className="text-[#e50914]">MU</span></p>
            <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-zinc-500">Ruang Kendali</p>
          </div>
          <button onClick={logout} aria-label="Keluar" className="ml-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-zinc-400"><LogOut className="h-4 w-4" aria-hidden /></button>
        </div>

        <nav aria-label="Bagian panel" className="mb-8 flex gap-2 overflow-x-auto pb-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {SECTIONS.map((s) => {
            const Icon = s.icon; const active = section === s.id;
            return (
              <button key={s.id} onClick={() => setSection(s.id)} aria-current={active ? "page" : undefined}
                className={cn("flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-semibold transition",
                  active ? "bg-[#e50914] text-white" : "border border-white/10 text-zinc-400")}>
                <Icon className="h-4 w-4" aria-hidden />{s.label}
              </button>
            );
          })}
        </nav>

        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-zinc-500">Panel Kontrol · {today}</p>
            <h1 className="font-display mt-2 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              {section === "ringkasan" ? <>Selamat datang<span className="text-[#e50914]">.</span></> :
               section === "koneksi" ? <>Koneksi <span className="text-gradient">API</span></> :
               section === "konten" ? <>Kelola <span className="text-gradient">konten</span></> :
               section === "download" ? <>Download <span className="text-gradient">drama</span></> :
               <>Cache &amp; <span className="text-gradient">data</span></>}
            </h1>
          </div>
          <p className="glass flex items-center gap-2.5 rounded-full py-2 pl-3 pr-4 text-xs font-semibold text-zinc-300">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:animate-none" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" /></span>
            Server sehat · {stats?.total ?? 0} judul terindeks
          </p>
        </header>

        {msg && <p role="status" className="mt-6 flex items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-5 py-3.5 text-sm text-zinc-200"><Activity className="h-4 w-4 shrink-0 text-[#e50914]" aria-hidden />{msg}</p>}

        {section === "download" && <DramaDownloads />}

        {section === "ringkasan" && (
          <>
            <section aria-label="Statistik" className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-4">
              {statCards.map((c) => {
                const Icon = c.icon;
                return (
                  <article key={c.label} className="glass-deep group rounded-3xl p-5 transition-transform duration-300 hover:-translate-y-1 sm:p-6">
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-300 transition group-hover:border-[#e50914]/50 group-hover:text-[#f26d6d]"><Icon className="h-[18px] w-[18px]" aria-hidden /></span>
                      <span className="h-px flex-1 mx-3 bg-white/[0.07]" aria-hidden />
                      <span className="h-1.5 w-1.5 rounded-full bg-[#e50914]" aria-hidden />
                    </div>
                    <p className="font-display mt-5 text-4xl font-semibold text-white sm:text-[42px]">{c.value ?? "—"}</p>
                    <p className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400">{c.label}</p>
                    <p className="mt-1 text-xs text-zinc-600">{c.hint}</p>
                  </article>
                );
              })}
            </section>

            <section aria-label="Ringkasan tambahan" className="glass-deep mt-3 grid grid-cols-3 divide-x divide-white/[0.06] rounded-3xl">
              {[["Unggulan", stats?.featured], ["Favorit pengguna", stats?.favorites], ["Riwayat tonton", stats?.history]].map(([l, v]) => (
                <div key={l as string} className="px-5 py-5 text-center sm:py-6">
                  <p className="font-display text-2xl text-white sm:text-3xl">{v ?? "—"}</p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500">{l}</p>
                </div>
              ))}
            </section>

            <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
              <section aria-label="Baru diperbarui" className="glass-deep rounded-3xl p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-semibold text-white">Baru diperbarui</h2>
                  <button onClick={() => setSection("konten")} className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f26d6d] transition hover:text-white">Kelola semua</button>
                </div>
                <ul className="mt-5 divide-y divide-white/[0.06]">
                  {items.slice(0, 6).map((r) => (
                    <li key={r.key} className="flex items-center gap-4 py-3">
                      {r.cover ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/image?url=${encodeURIComponent(r.cover)}`} alt="" className="h-14 w-10 shrink-0 rounded-lg object-cover ring-1 ring-white/10" /> : <span className="h-14 w-10 shrink-0 rounded-lg bg-white/5" aria-hidden />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-zinc-100">{r.title}</span>
                        <span className="mt-0.5 block text-xs capitalize text-zinc-500">{r.provider} · {r.views} kali ditonton</span>
                      </span>
                      {r.hidden ? <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">Tersembunyi</span> : null}
                      <Link href={detailHref(r)} className="shrink-0 rounded-full border border-white/10 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-[#e50914]/60 hover:text-white">Lihat</Link>
                    </li>
                  ))}
                  {!items.length && <li className="py-8 text-center text-sm text-zinc-500">Belum ada judul. Hangatkan cache dari menu Cache &amp; Data.</li>}
                </ul>
              </section>

              <section aria-label="Aksi cepat" className="glass-deep rounded-3xl p-6">
                <h2 className="font-display text-xl font-semibold text-white">Aksi cepat</h2>
                <div className="mt-5 space-y-2.5">
                  <button onClick={() => setSection("koneksi")} className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] px-4 py-3.5 text-left text-sm font-semibold text-zinc-200 transition hover:border-[#e50914]/50 hover:bg-[#e50914]/[0.06]">
                    <PlugZap className="h-4 w-4 text-[#f26d6d]" aria-hidden /> Periksa koneksi API
                  </button>
                  <button onClick={refreshCache} disabled={busy === "warm"} className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] px-4 py-3.5 text-left text-sm font-semibold text-zinc-200 transition hover:border-[#e50914]/50 hover:bg-[#e50914]/[0.06] disabled:opacity-50">
                    {busy === "warm" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <RefreshCw className="h-4 w-4 text-[#f26d6d]" aria-hidden />} Hangatkan cache beranda
                  </button>
                  <button onClick={() => download("json")} className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] px-4 py-3.5 text-left text-sm font-semibold text-zinc-200 transition hover:border-[#e50914]/50 hover:bg-[#e50914]/[0.06]">
                    <Download className="h-4 w-4 text-[#f26d6d]" aria-hidden /> Unduh katalog (JSON)
                  </button>
                </div>
                <p className="mt-6 border-t border-white/[0.06] pt-5 text-xs leading-relaxed text-zinc-600">
                  Provider terbanyak: <span className="text-zinc-300">{[...(stats?.providers ?? [])].sort((a, b) => b.n - a.n).slice(0, 3).map((p) => `${p.provider} (${p.n})`).join(" · ") || "—"}</span>
                </p>
              </section>
            </div>
          </>
        )}

        {section === "koneksi" && (
          <section aria-label="Koneksi API" className="glass-deep mt-8 rounded-3xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-2xl font-semibold text-white">Sambungan ke sumber konten</h2>
              <span className={cn("ml-auto flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider", settings?.apiKeySet ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-400/10 text-amber-300")}>
                <span className={cn("h-1.5 w-1.5 rounded-full", settings?.apiKeySet ? "bg-emerald-400" : "bg-amber-400")} aria-hidden />
                API key {settings?.apiKeySet ? "terpasang" : "belum dipasang"}
              </span>
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-500">
              Satu-satunya tempat kredensial disimpan. API key dan X-Forwarded-For hanya berada di server (database) dan tidak pernah dikirim ke browser pengunjung.
            </p>

            <dl className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/[0.07] bg-black/30 p-4">
                <dt className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Base URL</dt>
                <dd className="mt-1.5 truncate font-mono text-[13px] text-zinc-200" title={settings?.baseUrl}>{settings?.baseUrl ?? "—"}</dd>
              </div>
              <div className="rounded-2xl border border-white/[0.07] bg-black/30 p-4">
                <dt className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">API Key</dt>
                <dd className="mt-1.5 font-mono text-[13px] text-zinc-200">{settings ? (settings.apiKeySet ? `Tersimpan ${settings.apiKeyHint}` : "Belum diset") : "—"}</dd>
              </div>
              <div className="rounded-2xl border border-white/[0.07] bg-black/30 p-4">
                <dt className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">X-Forwarded-For</dt>
                <dd className="mt-1.5 truncate font-mono text-[13px] text-zinc-200" title={settings?.xff}>{settings?.xff || "Tidak dipakai"}</dd>
              </div>
            </dl>

            <form onSubmit={saveSettings} className="mt-7 grid gap-4 md:grid-cols-2">
              <label className="block text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400">Base URL
                <input value={form.baseUrl} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })} placeholder="https://api.sansekai.my.id/api"
                  className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/40 px-4 font-mono text-sm text-white outline-none transition focus:border-[#e50914]/70 focus:ring-2 focus:ring-[#e50914]/20" />
              </label>
              <label className="block text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400">API Key baru <span className="normal-case tracking-normal text-zinc-600">(kosongkan untuk mempertahankan)</span>
                <span className="relative mt-2 block">
                  <input value={form.apiKey} onChange={(e) => setForm({ ...form, apiKey: e.target.value })} type={showKey ? "text" : "password"} autoComplete="off" placeholder="Tempel API key di sini"
                    className="h-12 w-full rounded-xl border border-white/10 bg-black/40 pl-4 pr-12 font-mono text-sm text-white outline-none transition focus:border-[#e50914]/70 focus:ring-2 focus:ring-[#e50914]/20" />
                  <button type="button" onClick={() => setShowKey((v) => !v)} aria-label={showKey ? "Sembunyikan API key" : "Tampilkan API key"}
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-500 hover:text-white">
                    {showKey ? <EyeOff className="h-[18px] w-[18px]" aria-hidden /> : <Eye className="h-[18px] w-[18px]" aria-hidden />}
                  </button>
                </span>
              </label>
              <label className="block text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-400 md:col-span-2">X-Forwarded-For <span className="normal-case tracking-normal text-zinc-600">(opsional — untuk server yang diblokir sumber)</span>
                <input value={form.xff} onChange={(e) => setForm({ ...form, xff: e.target.value })} placeholder="Kosongkan bila tidak perlu"
                  className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/40 px-4 font-mono text-sm text-white outline-none transition focus:border-[#e50914]/70 focus:ring-2 focus:ring-[#e50914]/20" />
              </label>
              <div className="flex flex-wrap gap-2.5 md:col-span-2">
                <button type="submit" disabled={busy === "save"} className="btn-primary flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-bold text-white disabled:opacity-50">
                  {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Server className="h-4 w-4" aria-hidden />} Simpan Pengaturan
                </button>
                <button type="button" onClick={testConnection} disabled={busy === "test"} className="flex h-11 items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-5 text-sm font-semibold text-zinc-200 transition hover:border-white/30 disabled:opacity-50">
                  {busy === "test" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Activity className="h-4 w-4" aria-hidden />} Tes Koneksi
                </button>
                <a href="https://t.me/mugenginga" target="_blank" rel="noreferrer" className="flex h-11 items-center rounded-xl border border-white/12 px-5 text-sm font-semibold text-zinc-300 transition hover:border-[#e50914]/60 hover:text-white">Dapatkan API key gratis</a>
              </div>
            </form>
            <p className="mt-5 flex items-center gap-2 text-xs text-zinc-600"><ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Menyimpan pengaturan otomatis membersihkan cache API agar nilai baru langsung berlaku.</p>
          </section>
        )}

        {section === "konten" && (
          <section aria-label="Kelola konten" className="mt-8">
            <div className="grid gap-2.5 sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
              <input value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} placeholder="Cari judul…" aria-label="Cari judul"
                className="h-11 rounded-xl border border-white/10 bg-[#131316] px-4 text-sm outline-none transition focus:border-[#e50914]/70" />
              <select value={filter.provider} onChange={(e) => setFilter({ ...filter, provider: e.target.value })} aria-label="Provider" className="h-11 rounded-xl border border-white/10 bg-[#131316] px-3 text-sm">
                <option value="">Semua provider</option>{PROVIDERS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <select value={filter.hidden} onChange={(e) => setFilter({ ...filter, hidden: e.target.value })} aria-label="Status tampil" className="h-11 rounded-xl border border-white/10 bg-[#131316] px-3 text-sm">
                <option value="">Semua status</option><option value="0">Tampil</option><option value="1">Tersembunyi</option>
              </select>
              <select value={filter.order} onChange={(e) => setFilter({ ...filter, order: e.target.value })} aria-label="Urutkan" className="h-11 rounded-xl border border-white/10 bg-[#131316] px-3 text-sm">
                <option value="">Terbaru diperbarui</option><option value="views">Paling banyak ditonton</option><option value="title">Judul A–Z</option>
              </select>
            </div>
            <p className="mt-3 text-sm text-zinc-500">Menampilkan <span className="font-semibold text-zinc-200">{items.length} judul</span>. Menyembunyikan menghapus judul dari beranda, katalog, dan pencarian publik — data tetap aman dan bisa ditampilkan lagi kapan saja.</p>
            {selected.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[#e50914]/35 bg-[#e50914]/[0.07] px-4 py-3" role="status">
                <span className="text-sm font-bold text-white">{selected.length} dipilih</span>
                <span className="mx-1 h-4 w-px bg-white/15" aria-hidden />
                <button onClick={() => bulkApply({ hidden: true }, "Judul disembunyikan")} disabled={busy === "bulk"} className="rounded-lg bg-white/[0.07] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15 disabled:opacity-50">Sembunyikan</button>
                <button onClick={() => bulkApply({ hidden: false }, "Judul ditampilkan lagi")} disabled={busy === "bulk"} className="rounded-lg bg-white/[0.07] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15 disabled:opacity-50">Tampilkan</button>
                <button onClick={() => bulkApply({ featured: true }, "Judul dijadikan unggulan")} disabled={busy === "bulk"} className="rounded-lg bg-white/[0.07] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15 disabled:opacity-50">Jadikan Unggulan</button>
                <button onClick={() => { if (confirm(`Hapus ${selected.length} judul terpilih?`)) void bulkApply({ delete: true }, "Judul dihapus"); }} disabled={busy === "bulk"} className="rounded-lg bg-[#e50914] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#f6121d] disabled:opacity-50">Hapus</button>
                <button onClick={() => setSelected([])} className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white"><X className="h-3.5 w-3.5" aria-hidden /> Batal</button>
                {busy === "bulk" && <Loader2 className="h-4 w-4 animate-spin text-zinc-300" aria-hidden />}
              </div>
            )}

            <div className="glass-deep mt-4 hidden overflow-hidden rounded-3xl md:block"><div className="max-h-[660px] overflow-auto">
              <table className="w-full min-w-[840px] text-left text-sm">
                <thead>
                  <tr className="sticky top-0 z-10 border-b border-white/[0.07] bg-[#131316] text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 shadow-[0_1px_0_rgba(255,255,255,0.06)]">
                    <th className="w-12 px-4 py-4"><input type="checkbox" aria-label="Pilih semua di halaman ini" checked={items.length > 0 && selected.length === items.length} onChange={toggleSelectAll} className="h-4 w-4 accent-[#e50914]" /></th><th className="px-2 py-4">Judul</th><th className="px-4 py-4">Provider</th><th className="px-4 py-4">Episode</th><th className="px-4 py-4">Views</th><th className="px-4 py-4">Status</th><th className="px-6 py-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((r) => (
                    <tr key={r.key} className={cn("border-b border-white/[0.045] transition last:border-0 hover:bg-white/[0.025]", selected.includes(r.key) && "bg-[#e50914]/[0.06]")}>
                      <td className="w-12 px-4 py-3.5"><input type="checkbox" aria-label={`Pilih ${r.title}`} checked={selected.includes(r.key)} onChange={() => toggleSelect(r.key)} className="h-4 w-4 accent-[#e50914]" /></td><td className="px-6 py-3.5">
                        <div className="flex items-center gap-3.5">
                          {r.cover ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/image?url=${encodeURIComponent(r.cover)}`} alt="" className="h-14 w-10 shrink-0 rounded-lg object-cover ring-1 ring-white/10" /> : <span className="h-14 w-10 shrink-0 rounded-lg bg-white/5" aria-hidden />}
                          <span className="min-w-0"><span className="block max-w-[320px] truncate font-semibold text-zinc-100">{r.title}</span><span className="mt-0.5 block truncate text-xs text-zinc-600">{r.key}</span></span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 capitalize text-zinc-400">{r.provider}</td>
                      <td className="px-4 py-3.5 text-zinc-400">{r.episode_count ?? "—"}</td>
                      <td className="px-4 py-3.5 text-zinc-400">{r.views}</td>
                      <td className="px-4 py-3.5">
                        <span className="flex flex-wrap gap-1.5">
                          {r.hidden ? <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">Tersembunyi</span> : <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">Tampil</span>}
                          {r.featured ? <span className="rounded-full bg-[#e50914]/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#f26d6d]">Unggulan</span> : null}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Link href={detailHref(r)} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-white/40"><Eye className="h-3.5 w-3.5" aria-hidden /> Lihat</Link>
                          <button onClick={() => patch(r.key, { hidden: !r.hidden }, r.hidden ? "Judul ditampilkan lagi ke publik." : "Judul disembunyikan dari publik.")} disabled={busy === r.key}
                            className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-amber-300/50 disabled:opacity-50">
                            {r.hidden ? <Eye className="h-3.5 w-3.5" aria-hidden /> : <EyeOff className="h-3.5 w-3.5" aria-hidden />}{r.hidden ? "Tampilkan" : "Sembunyikan"}
                          </button>
                          <button onClick={() => patch(r.key, { featured: !r.featured }, r.featured ? "Status unggulan dicabut." : "Judul dijadikan unggulan beranda.")} disabled={busy === r.key}
                            className={cn("flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50", r.featured ? "border-[#e50914]/60 bg-[#e50914]/10 text-[#f26d6d]" : "border-white/10 text-zinc-200 hover:border-[#e50914]/50")}>
                            <Star className={cn("h-3.5 w-3.5", r.featured && "fill-current")} aria-hidden /> Unggulan
                          </button>
                          <button onClick={() => { if (confirm(`Hapus "${r.title}" dari katalog lokal?`)) patch(r.key, { delete: true }, "Judul dihapus."); }} disabled={busy === r.key}
                            className="flex items-center gap-1.5 rounded-lg border border-[#e50914]/25 px-2.5 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-[#e50914]/10 disabled:opacity-50">
                            <Trash2 className="h-3.5 w-3.5" aria-hidden /> Hapus
                          </button>
                          {busy === r.key && <Loader2 className="h-4 w-4 animate-spin self-center text-zinc-400" aria-hidden />}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!items.length && <tr><td colSpan={6} className="px-6 py-16 text-center text-zinc-500">Belum ada judul. Hangatkan cache beranda dulu dari menu Cache &amp; Data.</td></tr>}
                </tbody>
              </table></div><p className="border-t border-white/[0.06] px-6 py-3.5 text-xs text-zinc-500">Menampilkan <span className="font-semibold text-zinc-300">{items.length}</span> dari <span className="font-semibold text-zinc-300">{stats?.total ?? "—"}</span> judul di katalog lokal.</p></div>
          </section>
        )}

        {section === "konten" && (
          <ul className="mt-4 space-y-3 md:hidden" aria-label="Daftar konten (tampilan kartu)">
            {items.map((r) => (
              <li key={r.key} className={cn("glass-deep rounded-3xl p-4", selected.includes(r.key) && "ring-1 ring-[#e50914]/60")}>
                <div className="flex gap-3.5">
                  <input type="checkbox" aria-label={`Pilih ${r.title}`} checked={selected.includes(r.key)} onChange={() => toggleSelect(r.key)} className="mt-1 h-4 w-4 shrink-0 accent-[#e50914]" />
                  {r.cover ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/image?url=${encodeURIComponent(r.cover)}`} alt="" className="h-24 w-[68px] shrink-0 rounded-xl object-cover ring-1 ring-white/10" /> : <span className="h-24 w-[68px] shrink-0 rounded-xl bg-white/5" aria-hidden />}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-zinc-100">{r.title}</p>
                    <p className="mt-1 text-xs capitalize text-zinc-500">{r.provider} · {r.episode_count ?? "—"} episode · {r.views} views</p>
                    <p className="mt-2 flex flex-wrap gap-1.5">
                      {r.hidden ? <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">Tersembunyi</span> : <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">Tampil</span>}
                      {r.featured ? <span className="rounded-full bg-[#e50914]/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#f26d6d]">Unggulan</span> : null}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Link href={detailHref(r)} className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/10 text-[13px] font-semibold text-zinc-100"><Eye className="h-4 w-4" aria-hidden /> Lihat</Link>
                  <button onClick={() => patch(r.key, { hidden: !r.hidden }, r.hidden ? "Judul ditampilkan lagi ke publik." : "Judul disembunyikan dari publik.")} disabled={busy === r.key} className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/10 text-[13px] font-semibold text-zinc-100 disabled:opacity-50">
                    {r.hidden ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}{r.hidden ? "Tampilkan" : "Sembunyikan"}
                  </button>
                  <button onClick={() => patch(r.key, { featured: !r.featured }, r.featured ? "Status unggulan dicabut." : "Judul dijadikan unggulan beranda.")} disabled={busy === r.key} className={cn("flex h-10 items-center justify-center gap-1.5 rounded-xl border text-[13px] font-semibold disabled:opacity-50", r.featured ? "border-[#e50914]/60 bg-[#e50914]/10 text-[#f26d6d]" : "border-white/10 text-zinc-100")}><Star className={cn("h-4 w-4", r.featured && "fill-current")} aria-hidden /> Unggulan</button>
                  <button onClick={() => { if (confirm(`Hapus "${r.title}" dari katalog lokal?`)) patch(r.key, { delete: true }, "Judul dihapus."); }} disabled={busy === r.key} className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#e50914]/30 text-[13px] font-semibold text-red-300 disabled:opacity-50"><Trash2 className="h-4 w-4" aria-hidden /> Hapus</button>
                </div>
              </li>
            ))}
            {!items.length && <li className="glass-deep rounded-3xl px-6 py-12 text-center text-sm text-zinc-500">Belum ada judul. Hangatkan cache beranda dulu dari menu Cache &amp; Data.</li>}
          </ul>
        )}

        {section === "sistem" && (
          <section aria-label="Cache dan data" className="mt-8 grid gap-4 lg:grid-cols-2">
            <article className="glass-deep rounded-3xl p-6 sm:p-7">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-[#f26d6d]"><Database className="h-5 w-5" aria-hidden /></span>
              <h2 className="font-display mt-5 text-2xl font-semibold text-white">Cache API</h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-500"><span className="font-semibold text-zinc-200">{stats?.cacheEntries ?? 0} entri</span> tersimpan di SQLite. Katalog yang lebih baru disajikan dari cache; bila sumber bermasalah, data lama tetap tampil.</p>
              <div className="mt-6 flex flex-wrap gap-2.5">
                <button onClick={refreshCache} disabled={busy === "warm"} className="btn-primary flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-bold text-white disabled:opacity-50">
                  {busy === "warm" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <RefreshCw className="h-4 w-4" aria-hidden />} Hangatkan Beranda
                </button>
                <button onClick={clearCache} disabled={busy === "clear"} className="flex h-11 items-center gap-2 rounded-xl border border-white/12 px-5 text-sm font-semibold text-zinc-200 transition hover:border-white/30 disabled:opacity-50">
                  {busy === "clear" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />} Bersihkan Cache
                </button>
              </div>
            </article>

            <article className="glass-deep rounded-3xl p-6 sm:p-7">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-[#f26d6d]"><Download className="h-5 w-5" aria-hidden /></span>
              <h2 className="font-display mt-5 text-2xl font-semibold text-white">Ekspor katalog</h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-500">Unduh seluruh katalog lokal (sesuai filter di menu Kelola Konten) untuk arsip atau migrasi.</p>
              <div className="mt-6 flex flex-wrap gap-2.5">
                <button onClick={() => download("json")} className="btn-primary flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-bold text-white"><Download className="h-4 w-4" aria-hidden /> JSON</button>
                <button onClick={() => download("csv")} className="flex h-11 items-center gap-2 rounded-xl border border-white/12 px-5 text-sm font-semibold text-zinc-200 transition hover:border-white/30"><Download className="h-4 w-4" aria-hidden /> CSV</button>
              </div>
            </article>

            <article className="rounded-3xl border border-[#e50914]/25 bg-[#e50914]/[0.04] p-6 sm:p-7 lg:col-span-2">
              <div className="flex flex-wrap items-center gap-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#e50914]/15 text-red-300"><X className="h-5 w-5" aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl font-semibold text-white">Zona berbahaya</h2>
                  <p className="mt-1 text-sm text-zinc-400">Hapus permanen semua judul yang sedang tersembunyi dari katalog lokal. Tindakan ini tidak dapat dibatalkan.</p>
                </div>
                <button onClick={() => { if (confirm("Hapus SEMUA judul tersembunyi?")) fetch("/api/admin/media?onlyHidden=1", { method: "DELETE" }).then(() => { setMsg("Judul tersembunyi dibersihkan."); void loadMedia(); }); }}
                  className="flex h-11 items-center gap-2 rounded-xl bg-[#e50914] px-5 text-sm font-bold text-white transition hover:bg-[#f6121d]">
                  <Trash2 className="h-4 w-4" aria-hidden /> Hapus Semua Tersembunyi
                </button>
              </div>
            </article>
          </section>
        )}

        <p className="mt-12 border-t border-white/[0.06] pt-6 text-xs text-zinc-600">
          DramaMu Ruang Kendali · sesi Anda terlindungi · semua perubahan tercatat di audit log internal.
        </p>
      </main>
    </div>
  );
}
