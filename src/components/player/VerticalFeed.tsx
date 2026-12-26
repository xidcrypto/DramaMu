"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DramaDetail } from "@/lib/types";
import { VideoSlide } from "./VideoSlide";
import { EpisodeSheet } from "./EpisodeSheet";

export function VerticalFeed({ detail, startEpisode }: { detail: DramaDetail; startEpisode: number }) {
  const episodes = detail.episodes;
  const [index, setIndex] = useState(() => Math.max(0, episodes.findIndex((e) => e.number === startEpisode)));
  const [sheet, setSheet] = useState(false);
  const [sound, setSound] = useState({ muted: false, autoMuted: false });
  const onMuteChange = useCallback((muted: boolean, autoMuted = false) => setSound({ muted, autoMuted }), []);
  const containerRef = useRef<HTMLDivElement>(null);
  const lock = useRef(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const initial = Math.max(0, episodes.findIndex(e => e.number === startEpisode));
    el.scrollTo({ top: initial * el.clientHeight, behavior: "instant" });
  }, [episodes, startEpisode]);

  const goTo = useCallback((i: number, scroll = true) => {
    const el = containerRef.current; if (!el || !episodes.length) return;
    const clamped = Math.min(Math.max(i, 0), episodes.length - 1);
    setIndex(clamped);
    if (scroll) el.scrollTo({ top: clamped * el.clientHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    history.replaceState(null, "", `/watch/${detail.provider}/${detail.slug}/${episodes[clamped].number}`);
  }, [detail.provider, detail.slug, episodes]);

  useEffect(() => {
    const el = containerRef.current; if (!el) return;
    const onScroll = () => {
      const now = Date.now(); if (now - lock.current < 400) return;
      const i = Math.round(el.scrollTop / el.clientHeight);
      if (i !== index && i >= 0 && i < episodes.length) {
        lock.current = now; setIndex(i);
        history.replaceState(null, "", `/watch/${detail.provider}/${detail.slug}/${episodes[i].number}`);
      }
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [detail.provider, detail.slug, episodes, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sheet || (e.target as HTMLElement)?.closest("input, button, textarea, select, [role=dialog], dialog")) return;
      if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "j") { e.preventDefault(); goTo(index + 1); }
      else if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "k") { e.preventDefault(); goTo(index - 1); }
      else if (e.key === "Escape") setSheet(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, index, sheet]);

  const visible = episodes.map((ep, i) => ({ ep, i })).filter(({ i }) => Math.abs(i - index) <= 1);

  return (
    <div className="watch-feed fixed inset-0 z-[60] h-[100dvh] w-full bg-black">
      <div className="relative h-full w-full">
      <div ref={containerRef} className="h-[100dvh] w-full snap-y snap-mandatory overflow-y-scroll overscroll-y-contain scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {episodes.map((ep) => {
          const near = visible.some((v) => v.i === episodes.indexOf(ep));
          return near ? (
            <div key={ep.number} data-idx={episodes.indexOf(ep)}>
              <VideoSlide item={detail} episode={ep} active={episodes.indexOf(ep) === index && !sheet}
                muted={sound.muted} autoMuted={sound.autoMuted} onMuteChange={onMuteChange}
                onShowEpisodes={() => setSheet(true)} isLast={episodes.indexOf(ep) === episodes.length - 1}
                onEndedNext={() => goTo(index + 1)} />
            </div>
          ) : (
            <div key={ep.number} className="h-[100dvh] snap-start snap-always bg-black" aria-hidden />
          );
        })}
      </div>
      {sheet && <EpisodeSheet episodes={episodes} current={episodes[index]?.number ?? startEpisode} onClose={() => setSheet(false)} onSelect={(n) => { const i = episodes.findIndex((e) => e.number === n); if (i >= 0) goTo(i); setSheet(false); }} />}
      </div>
    </div>
  );
}
