import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { ChevronsLeftRight } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Aceternity UI — Compare (https://ui.aceternity.com/components/compare)
 * Diadaptasi: menerima `first` / `second` berupa ReactNode (bukan URL gambar)
 * sehingga bisa membandingkan visual data "sebelum" vs "sesudah".
 * Mode: geser (drag) di semua perangkat + autoplay sampai user berinteraksi.
 */
interface CompareProps {
  first: ReactNode;
  second: ReactNode;
  firstLabel?: string;
  secondLabel?: string;
  initial?: number;
  autoplay?: boolean;
  className?: string;
}

export function Compare({
  first,
  second,
  firstLabel,
  secondLabel,
  initial = 50,
  autoplay = true,
  className,
}: CompareProps) {
  const [pos, setPos] = useState(initial);
  const [touched, setTouched] = useState(false);
  const dragging = useRef(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoplay || touched) return;
    const start = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const t = ((now - start) / 5000) % 2;
      const p = t < 1 ? t : 2 - t;
      setPos(20 + p * 60);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [autoplay, touched]);

  const move = useCallback((clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  }, []);

  return (
    <div
      ref={ref}
      className={cn("relative touch-pan-y select-none overflow-hidden", className)}
      onPointerDown={(e) => {
        dragging.current = true;
        setTouched(true);
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => dragging.current && move(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <div className="absolute inset-0">{second}</div>
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        {first}
      </div>

      {firstLabel && (
        <span className="eyebrow absolute left-3 top-3 z-10 rounded-full bg-white/90 px-2.5 py-1 text-ink shadow-card">
          {firstLabel}
        </span>
      )}
      {secondLabel && (
        <span className="eyebrow absolute right-3 top-3 z-10 rounded-full bg-white/90 px-2.5 py-1 text-ink shadow-card">
          {secondLabel}
        </span>
      )}

      <motion.div className="absolute inset-y-0 z-20 w-px bg-accent" style={{ left: `${pos}%` }}>
        <div className="absolute inset-y-0 -left-8 w-16 bg-gradient-to-r from-transparent via-accent/15 to-transparent" />
        <button
          type="button"
          aria-label="Geser untuk membandingkan"
          className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full bg-accent text-on-accent shadow-float"
        >
          <ChevronsLeftRight size={16} />
        </button>
      </motion.div>
    </div>
  );
}
