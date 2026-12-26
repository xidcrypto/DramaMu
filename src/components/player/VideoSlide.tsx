"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import Link from "next/link";
import { ArrowLeft, Check, ChevronDown, ChevronsRight, Eye, EyeOff, Heart, ListVideo, Loader2, Maximize, Pause, PictureInPicture2, Play, RotateCcw, RotateCw, Share2, Volume2, VolumeX, KeyRound, AlertCircle } from "lucide-react";
import type { Episode, MediaItem, StreamInfo } from "@/lib/types";
import { useHoldToSpeed } from "./useHoldToSpeed";
import { cn } from "@/lib/utils";

interface Props {
  item: MediaItem; episode: Episode; active: boolean; onShowEpisodes: () => void; isLast: boolean; onEndedNext: () => void;
  muted: boolean; autoMuted: boolean; onMuteChange: (muted: boolean, autoMuted?: boolean) => void;
}
type Feedback = "play" | "pause" | "back" | "forward" | "favorite" | "copied";
const feedbackIcons = { play: Play, pause: Pause, back: RotateCcw, forward: RotateCw, favorite: Heart, copied: Check };

async function fetchStream(provider: string, slug: string, ep: number, signal: AbortSignal): Promise<StreamInfo> {
  const r = await fetch(`/api/stream?provider=${provider}&slug=${encodeURIComponent(slug)}&episode=${ep}`, { cache: "no-store", signal });
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; stream?: StreamInfo; code?: string; message?: string };
  if (!r.ok || !j.ok || !j.stream) throw Object.assign(new Error(j.message || "Stream gagal dimuat."), { code: j.code || "UPSTREAM_ERROR" });
  return j.stream;
}

function fmt(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}

export function VideoSlide({ item, episode, active, onShowEpisodes, isLast, onEndedNext, muted, autoMuted, onMuteChange: setMuted }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [stream, setStream] = useState<StreamInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsKey, setNeedsKey] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [flash, setFlash] = useState<{ kind: Feedback; id: number } | null>(null);
  const [fav, setFav] = useState(false);
  const [savingFav, setSavingFav] = useState(false);
  const [retry, setRetry] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [focus, setFocus] = useState(false);
  const [pip, setPip] = useState(false);
  const hold = useHoldToSpeed(videoRef);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTap = useRef<{ t: number; x: number } | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealOnly = useRef(false);
  const chromeHidden = focus || !controlsVisible;

  const wakeControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    if (playing && active && !waiting && !error) {
      hideTimer.current = setTimeout(() => {
        if (!sectionRef.current?.querySelector(":focus-visible")) setControlsVisible(false);
      }, 3000);
    }
  }, [playing, active, waiting, error]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- playback changes reset idle controls
    wakeControls();
    return () => { if (hideTimer.current) clearTimeout(hideTimer.current); };
  }, [wakeControls]);

  const feedback = useCallback((kind: Feedback) => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
    setFlash({ kind, id: Date.now() });
    flashTimer.current = setTimeout(() => setFlash(null), 650);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    // Reset each attempt so retry does not keep a failed video source mounted.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError(null); setNeedsKey(false); setStream(null); setWaiting(true);
    fetchStream(item.provider, item.slug, episode.number, controller.signal).then(setStream).catch((e: unknown) => {
      if (controller.signal.aborted) return;
      setNeedsKey((e as { code?: string }).code === "API_KEY_REQUIRED");
      setError(e instanceof Error ? e.message : "Video gagal dimuat.");
    });
    return () => controller.abort();
  }, [item.provider, item.slug, episode.number, retry]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/favorites", { signal: controller.signal }).then(r => r.json()).then(j => {
      setFav(Boolean(j.keys?.includes(`${item.provider}:${item.id}`)));
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability detection
    setPip(Boolean(document.pictureInPictureEnabled));
    return () => controller.abort();
  }, [item.provider, item.id]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !stream) return;
    const controller = new AbortController();
    let hls: Hls | undefined;
    const onMeta = () => {
      setDur(Number.isFinite(v.duration) ? v.duration : 0);
      fetch("/api/history", { signal: controller.signal }).then(r => r.json()).then((j: { items?: { media_key: string; episode: number; progress_sec: number }[] }) => {
        const h = j.items?.find(x => x.media_key === `${item.provider}:${item.id}` && x.episode === episode.number);
        if (!controller.signal.aborted && h && h.progress_sec > 5 && h.progress_sec < v.duration * 0.95) v.currentTime = h.progress_sec;
      }).catch(() => {});
    };
    v.addEventListener("loadedmetadata", onMeta, { once: true });
    if (stream.type === "hls" && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: false, maxBufferLength: 30 });
      hls.loadSource(stream.url); hls.attachMedia(v);
      hls.on(Hls.Events.ERROR, (_e, d) => { if (d?.fatal) setError("Video gagal dimuat. Silakan coba kembali."); });
    } else v.src = stream.url;
    return () => { controller.abort(); v.removeEventListener("loadedmetadata", onMeta); hls?.destroy(); v.pause(); v.removeAttribute("src"); v.load(); };
  }, [stream, item.provider, item.id, episode.number]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !stream) return;
    let cancelled = false;
    if (active) v.play().catch((e: DOMException) => {
      if (cancelled) return;
      if (e.name === "NotAllowedError" && !v.muted) {
        v.muted = true;
        setMuted(true, true);
        v.play().catch(() => { if (!cancelled) setWaiting(false); });
      } else setWaiting(false);
    });
    else v.pause();
    return () => { cancelled = true; };
  }, [active, stream, setMuted]);

  const unlockSound = useCallback(() => {
    if (!autoMuted) return;
    if (videoRef.current) videoRef.current.muted = false;
    setMuted(false);
  }, [autoMuted, setMuted]);

  useEffect(() => {
    if (!active && tapTimer.current) { clearTimeout(tapTimer.current); tapTimer.current = null; lastTap.current = null; }
    return () => { if (tapTimer.current) clearTimeout(tapTimer.current); if (flashTimer.current) clearTimeout(flashTimer.current); };
  }, [active]);

  const saveProgress = useCallback((force = false) => {
    const v = videoRef.current; if (!v || !Number.isFinite(v.duration) || !v.duration) return;
    const payload = JSON.stringify({ mediaKey: `${item.provider}:${item.id}`, episode: episode.number, progressSec: v.currentTime, durationSec: v.duration });
    if (force && navigator.sendBeacon) { navigator.sendBeacon("/api/history", new Blob([payload], { type: "application/json" })); return; }
    fetch("/api/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(() => {});
  }, [item.provider, item.id, episode.number]);

  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => saveProgress(), 5000);
    return () => { clearInterval(t); saveProgress(true); };
  }, [active, saveProgress]);

  const togglePlay = useCallback(() => {
    const v = videoRef.current; if (!v || !stream || error) return;
    if (v.paused) v.play().then(() => feedback("play")).catch(() => {});
    else { v.pause(); saveProgress(); feedback("pause"); }
  }, [stream, error, saveProgress, feedback]);

  const seekBy = useCallback((seconds: number) => {
    const v = videoRef.current; if (!v || !Number.isFinite(v.duration)) return;
    v.currentTime = Math.min(v.duration, Math.max(0, v.currentTime + seconds));
    setTime(v.currentTime); feedback(seconds > 0 ? "forward" : "back");
  }, [feedback]);

  const fullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else if (sectionRef.current?.requestFullscreen) void sectionRef.current.requestFullscreen().catch(() => {});
    else (videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.();
  }, []);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("button, input, a, [role=dialog], textarea, select") || e.altKey || e.ctrlKey || e.metaKey) return;
      wakeControls(); unlockSound();
      if (e.code === "Space") { e.preventDefault(); togglePlay(); }
      if (e.key === "m") setMuted(!muted);
      if (e.key === "f") fullscreen();
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); seekBy(e.key === "ArrowLeft" ? -10 : 10); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, togglePlay, seekBy, fullscreen, wakeControls, unlockSound, muted, setMuted]);

  const onTap = (e: React.PointerEvent<HTMLDivElement>) => {
    if (revealOnly.current) { wakeControls(); return; }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left; const now = Date.now(); const prev = lastTap.current;
    if (prev && now - prev.t < 280 && Math.abs(x - prev.x) < 80) {
      if (tapTimer.current) clearTimeout(tapTimer.current);
      lastTap.current = null;
      if (x < rect.width / 3) seekBy(-10);
      else if (x > rect.width * 2 / 3) seekBy(10);
      else togglePlay();
      return;
    }
    if (tapTimer.current) clearTimeout(tapTimer.current);
    lastTap.current = { t: now, x };
    tapTimer.current = setTimeout(() => { lastTap.current = null; togglePlay(); }, 280);
  };

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: `${item.title} • Episode ${episode.number}`, url: location.href });
      else { await navigator.clipboard.writeText(location.href); feedback("copied"); }
    } catch {}
  };
  const toggleFav = async () => {
    if (savingFav) return;
    setSavingFav(true);
    try {
      const r = await fetch("/api/favorites", { method: fav ? "DELETE" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mediaKey: `${item.provider}:${item.id}` }) });
      if (r.ok) { setFav(!fav); if (!fav) feedback("favorite"); }
    } finally { setSavingFav(false); }
  };

  const FlashIcon = flash ? feedbackIcons[flash.kind] : Play;
  const progress = dur ? Math.min(100, time / dur * 100) : 0;
  return (
    <section ref={sectionRef} aria-label={`${item.title} episode ${episode.number}`} data-controls-visible={controlsVisible} onPointerMove={e => { if (active && e.pointerType === "mouse") wakeControls(); }} onFocusCapture={wakeControls} onPointerDownCapture={() => { revealOnly.current = !controlsVisible; wakeControls(); unlockSound(); }} className={cn("cinema-player relative h-[100dvh] w-full snap-start snap-always overflow-hidden bg-black", hold.holding && "is-boosting", !controlsVisible && "cursor-none")}>
      {item.cover && <div className="pointer-events-none absolute inset-0 scale-110 bg-cover bg-center opacity-20 blur-3xl" style={{ backgroundImage: `url(/api/image?url=${encodeURIComponent(item.cover)})` }} aria-hidden />}
      <div className="absolute inset-0 touch-pan-y select-none [-webkit-touch-callout:none]" data-video-gesture
        onPointerDown={hold.onPointerDown} onPointerMove={hold.onPointerMove}
        onPointerUp={e => { if (hold.onPointerUp()) onTap(e); }}
        onPointerCancel={hold.onPointerCancel} onPointerLeave={hold.onPointerLeave} onContextMenu={e => e.preventDefault()}>
        <video ref={videoRef} className="h-full w-full object-contain" playsInline preload="metadata" muted={muted}
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onWaiting={() => setWaiting(true)} onPlaying={() => setWaiting(false)} onCanPlay={() => setWaiting(false)}
          onError={() => { if (stream) setError("Video gagal dimuat. Coba muat ulang episode ini."); }}
          onTimeUpdate={() => { const v = videoRef.current; if (v) setTime(v.currentTime); }}
          onProgress={() => { const v = videoRef.current; if (v?.buffered.length) setBuffered(v.buffered.end(v.buffered.length - 1)); }}
          onEnded={() => { saveProgress(true); if (!isLast) onEndedNext(); }} />
      </div>

      <div className={cn("player-topbar pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent pb-14 pl-17 pr-4 pt-[max(0.75rem,env(safe-area-inset-top))]", chromeHidden && "player-chrome-hidden")}>
        <Link href={`/${item.provider === "anime" ? "anime" : `drama/${item.provider}`}/${item.slug}`} aria-label="Kembali ke detail" className="player-icon pointer-events-auto absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))]"><ArrowLeft /></Link>
        <div><p className="text-[10px] font-semibold tracking-[.22em] text-white/55 uppercase">Sedang ditonton</p><p className="mt-0.5 text-xs font-medium">Episode {String(episode.number).padStart(2, "0")} <span className="text-white/35">/ {item.episodeCount || "—"}</span></p></div>
        <span className="player-glass rounded-full px-3 py-1.5 text-[10px] font-semibold tracking-widest uppercase">{item.provider}</span>
      </div>
      <button onClick={() => setFocus(!focus)} aria-label={focus ? "Tampilkan kontrol" : "Mode fokus"} aria-pressed={focus} className={cn("player-icon player-chrome absolute right-4 top-[max(4.5rem,calc(env(safe-area-inset-top)+3.5rem))] z-10", !controlsVisible && "player-chrome-hidden")} title="Mode fokus">{focus ? <EyeOff /> : <Eye />}</button>

      {(!stream || waiting) && !error && <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4"><div className="player-glass grid h-16 w-16 place-items-center rounded-2xl"><Loader2 className="h-7 w-7 animate-spin text-white/80" /></div><p className="text-xs tracking-wide text-white/70">{stream ? "Menyiapkan gambar…" : `Memuat episode ${episode.number}…`}</p></div>}
      {hold.holding && <div className="player-boost pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center"><span className="player-glass flex items-center gap-3 rounded-full px-5 py-2.5"><ChevronsRight className="boost-arrows h-5 w-5 text-amber-300" /><b className="text-sm">2×</b><span className="text-xs text-white/60">Lepas untuk kembali</span></span></div>}
      {flash && <div key={flash.id} aria-hidden className={cn("player-feedback pointer-events-none absolute inset-0 z-10 flex items-center justify-center", flash.kind === "back" && "!justify-start pl-10", flash.kind === "forward" && "!justify-end pr-10")}><div className={cn("player-feedback-orb flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-full", flash.kind === "favorite" && "text-rose-400")}><FlashIcon className={cn("h-9 w-9", flash.kind === "favorite" && "fill-current")} strokeWidth={1.6} />{["back", "forward"].includes(flash.kind) && <span className="text-xs font-semibold">10 detik</span>}{flash.kind === "copied" && <span className="text-[10px]">Tersalin</span>}</div></div>}
      {!playing && stream && !error && !waiting && !flash && <button onClick={togglePlay} aria-label="Putar video" className="player-play absolute inset-0 m-auto grid h-20 w-20 place-items-center rounded-full"><Play className="ml-1 h-8 w-8 fill-white" strokeWidth={1.5} /></button>}

      {error && <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/75 p-6 backdrop-blur-md"><div className="player-glass w-full max-w-sm rounded-3xl p-7 text-center">{needsKey ? <KeyRound className="mx-auto h-9 w-9 text-amber-300" /> : <AlertCircle className="mx-auto h-9 w-9 text-rose-300" />}<h2 className="mt-5 text-lg font-semibold">{needsKey ? "API key diperlukan" : "Episode belum bisa diputar"}</h2><p className="mt-3 text-sm leading-relaxed text-white/55">{error}</p>{!needsKey && <button onClick={() => setRetry(n => n + 1)} className="btn-primary mt-6 inline-flex min-h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold"><RotateCcw className="h-4 w-4" />Coba lagi</button>}</div></div>}

      <div className={cn("player-chrome absolute bottom-0 inset-x-0 bg-gradient-to-t from-black via-black/75 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-24 pointer-events-none", chromeHidden && "player-chrome-hidden")}>
        <div className="pointer-events-auto">
          {muted && stream && !error && <button onClick={() => setMuted(false)} className="player-glass mb-4 inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-xs font-medium"><VolumeX className="h-4 w-4" /><span>Ketuk untuk suara</span><span className="ml-1 h-1.5 w-1.5 rounded-full bg-amber-300" /></button>}
          <div className="pr-14"><div className="mb-2 flex items-center gap-2 text-[10px] font-semibold tracking-[.18em] text-white/50 uppercase"><span className="h-px w-5 bg-[#e50914]" />Episode {String(episode.number).padStart(2, "0")}</div><h2 className="line-clamp-2 text-xl font-semibold leading-tight tracking-tight sm:text-2xl">{item.title}</h2></div>
          <div className="mt-4 flex items-center justify-between text-[10px] font-medium text-white/50"><span className="tabular-nums text-white/80">{fmt(time)} <span className="mx-1 text-white/25">/</span> {fmt(dur)}</span><span className="flex items-center gap-1"><ChevronsRight className="h-3 w-3" />Tahan untuk 2×</span></div>
          <div className="player-progress relative mt-1 flex h-7 items-center">
            <div className="pointer-events-none absolute inset-x-0 h-1 rounded-full bg-white/15"><div className="absolute h-full rounded-full bg-white/20" style={{ width: `${dur ? Math.min(100, buffered / dur * 100) : 0}%` }} /><div className="absolute h-full rounded-full bg-[#e50914]" style={{ width: `${progress}%` }} /></div>
            <input aria-label="Posisi pemutaran" aria-valuetext={`${fmt(time)} dari ${fmt(dur)}`} type="range" min={0} max={dur || 1} step={0.1} value={Math.min(time, dur || 1)} disabled={!dur} onChange={e => { if (videoRef.current) videoRef.current.currentTime = Number(e.target.value); setTime(Number(e.target.value)); }} className="player-range relative w-full" />
          </div>
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-0.5"><button className="player-tool" aria-label={playing ? "Jeda" : "Putar"} onClick={togglePlay}>{playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}</button><button className="player-tool" aria-label="Mundur 10 detik" onClick={() => seekBy(-10)}><RotateCcw /></button><button className="player-tool" aria-label="Maju 10 detik" onClick={() => seekBy(10)}><RotateCw /></button></div>
            <div className="flex items-center gap-0.5"><button className="player-tool !text-xs font-semibold tabular-nums" aria-label={`Kecepatan ${speed} kali. Klik untuk mengubah`} title="Ubah kecepatan" onClick={() => { const rates = [1, 1.25, 1.5, 2]; const next = rates[(rates.indexOf(speed) + 1) % rates.length]; setSpeed(next); if (videoRef.current) videoRef.current.playbackRate = next; }}>{speed}×</button><button className="player-tool" aria-label={muted ? "Aktifkan suara" : "Bisukan"} onClick={() => setMuted(!muted)}>{muted ? <VolumeX /> : <Volume2 />}</button>{pip && <button className="player-tool hidden sm:flex" aria-label="Picture in picture" onClick={() => { if (document.pictureInPictureElement) void document.exitPictureInPicture().catch(() => {}); else void videoRef.current?.requestPictureInPicture?.().catch(() => {}); }}><PictureInPicture2 /></button>}<button className="player-tool" aria-label="Layar penuh" onClick={fullscreen}><Maximize /></button></div>
          </div>
        </div>
      </div>

      <div className={cn("player-chrome player-actions absolute right-4 bottom-[245px] z-10 flex flex-col items-center gap-5", chromeHidden && "player-chrome-hidden")}>
        <button onClick={() => void toggleFav().catch(() => {})} disabled={savingFav} aria-label="Favorit" aria-pressed={fav} className="player-action group"><span className={cn("player-icon", fav && "!border-rose-400/30 !bg-rose-500/15 text-rose-400")}><Heart className={cn(fav && "fill-current")} /></span><span>Simpan</span></button>
        <button onClick={onShowEpisodes} aria-label="Daftar episode" className="player-action"><span className="player-icon"><ListVideo /></span><span>Episode</span></button>
        <button onClick={share} aria-label="Bagikan" className="player-action"><span className="player-icon"><Share2 /></span><span>Bagikan</span></button>
      </div>
      {!isLast && <div className={cn("player-swipe pointer-events-none absolute left-1/2 top-[max(5rem,calc(env(safe-area-inset-top)+4rem))] -translate-x-1/2 flex items-center gap-1 text-[10px] tracking-wide text-white/40", chromeHidden && "opacity-0")}><ChevronDown className="h-3 w-3" />Geser untuk episode berikutnya</div>}
      <span className="sr-only" role="status">{hold.holding ? "Kecepatan 2 kali" : flash?.kind === "copied" ? "Tautan disalin" : ""}</span>
    </section>
  );
}
