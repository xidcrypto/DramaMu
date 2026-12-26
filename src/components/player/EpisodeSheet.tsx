"use client";
import { useEffect, useRef } from "react";
import { ListVideo, Lock, Play, X } from "lucide-react";
import type { Episode } from "@/lib/types";

export function EpisodeSheet({ episodes, current, onClose, onSelect }: {
  episodes: Episode[]; current: number; onClose: () => void; onSelect: (n: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    el?.showModal();
    el?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
    return () => { el?.close(); previous?.focus(); };
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby="episode-heading" onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }} className="episode-dialog m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 text-white">
      <div className="episode-panel absolute inset-x-0 bottom-0 mx-auto flex max-h-[75dvh] max-w-[560px] flex-col rounded-t-[28px] border border-white/10 bg-[#151518] shadow-2xl">
        <div className="mx-auto mt-3 h-1 w-9 shrink-0 rounded-full bg-white/20" />
        <div className="flex shrink-0 items-center gap-3 border-b border-white/5 px-6 pb-5 pt-4"><div className="player-icon !rounded-xl"><ListVideo /></div><div className="flex-1"><h2 id="episode-heading" className="text-lg font-semibold tracking-tight">Pilih episode</h2><p className="mt-0.5 text-xs text-white/45">{episodes.length} episode · Lanjutkan ceritamu</p></div><button autoFocus onClick={onClose} aria-label="Tutup daftar episode" className="player-tool"><X /></button></div>
        <ol className="grid grid-cols-4 gap-2.5 overflow-y-auto overscroll-contain px-5 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:grid-cols-5">
          {episodes.map(ep => <li key={ep.number}><button onClick={() => onSelect(ep.number)} aria-label={`Episode ${ep.number}${ep.number === current ? ", sedang diputar" : ""}`} aria-current={ep.number === current ? "true" : undefined} className={`episode-tile flex h-16 w-full flex-col items-center justify-center gap-1 rounded-xl border text-sm font-semibold ${ep.number === current ? "border-[#e50914]/60 bg-[#e50914]/15 text-white" : "border-white/5 bg-white/[.025] text-white/65 hover:border-white/20 hover:bg-white/10"}`}><span className="flex items-center gap-1.5">{ep.number === current ? <Play className="h-3 w-3 fill-[#e50914] text-[#e50914]" /> : ep.locked ? <Lock className="h-3 w-3" /> : null}{String(ep.number).padStart(2, "0")}</span>{ep.number === current && <span className="text-[8px] font-medium tracking-wide text-rose-300">DIPUTAR</span>}</button></li>)}
        </ol>
      </div>
    </dialog>
  );
}
