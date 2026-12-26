import { useCallback, useEffect, useRef, useState } from "react";

/** Hold (>=250ms, movement <=10px) -> 2x speed; release -> back to 1x. */
export function useHoldToSpeed(videoRef: React.RefObject<HTMLVideoElement | null>) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const active = useRef(false);
  const consumed = useRef(false);
  const previousRate = useRef(1);

  const end = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (active.current) {
      const v = videoRef.current;
      if (v) v.playbackRate = previousRate.current;
      active.current = false;
    }
    start.current = null;
    setHolding(false);
  }, [videoRef]);

  useEffect(() => end, [end]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    end();
    consumed.current = false;
    start.current = { x: e.clientX, y: e.clientY };
    timer.current = setTimeout(() => {
      const v = videoRef.current;
      if (v && start.current && !v.paused) { previousRate.current = v.playbackRate; v.playbackRate = 2; active.current = true; consumed.current = true; setHolding(true); }
    }, 250);
  }, [videoRef, end]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!start.current) return;
    const dx = e.clientX - start.current.x; const dy = e.clientY - start.current.y;
    if (Math.hypot(dx, dy) > 10) { consumed.current = true; end(); }
  }, [end]);

  const onPointerUp = () => {
    const isTap = Boolean(start.current) && !consumed.current;
    end();
    return isTap;
  };
  return { holding, onPointerDown, onPointerMove, onPointerUp, onPointerCancel: end, onPointerLeave: end };
}
