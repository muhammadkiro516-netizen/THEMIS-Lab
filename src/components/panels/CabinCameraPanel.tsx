import { Camera, ScanLine, Signal } from "lucide-react";
import { useCabinLab } from "@/cabin/useCabinLab";
import { useThemisStore } from "@/store/useThemisStore";
import { DENSITY_COLOR, DENSITY_LABEL, UNSURE_COLOR, percent } from "@/lib/format";
import { isLocked } from "@/engine/platformCue";

/**
 * Umpan kamera fisheye di dalam kabin — kamera 01 (gerbong 1).
 *
 * Meniru tampilan kamera plafon: satu lensa fisheye menghadap ke bawah ke
 * area lantai gerbong. Nilai okupansi mengikuti data gerbong 1 secara live.
 */
export function CabinCameraPanel({ className }: { className?: string }) {
  // Gerbong yang sedang jadi fokus: dipilih → asal saran → gerbong 1.
  const focusId = useThemisStore((s) => s.selectedCarId ?? s.redistribution?.fromCarId ?? 1);
  const car = useThemisStore((s) => s.cars[focusId - 1]);
  const openLab = useCabinLab((s) => s.openLab);
  const sat = useThemisStore((s) => s.saturated[focusId] ?? false);
  if (!car) return null;

  const locked = isLocked(car.occupancyRatio, sat);
  const color = locked ? UNSURE_COLOR : DENSITY_COLOR[car.densityIndicator];

  return (
    <button
      type="button"
      onClick={() => openLab(car.carId)}
      title="Buka Lab Kamera & AI gerbong ini"
      data-tour="cabin-lab"
      className={`group pointer-events-auto block w-36 text-left overflow-hidden rounded-xl border border-white/10 bg-ink/95 shadow-[0_12px_30px_-12px_rgba(10,13,26,0.8)] sm:w-44 ${className ?? ""}`}
    >
      <div className="relative aspect-square overflow-hidden">
        <img
          src="/fisheye-cam1.jpg"
          alt={`Umpan kamera fisheye di dalam kabin gerbong ${car.carId}`}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ transform: "scale(1.06)" }}
        />
        {/* Vignette lensa fisheye */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ boxShadow: "inset 0 0 46px 16px rgba(0,0,0,0.9), inset 0 0 8px 2px rgba(0,0,0,0.6)" }}
        />
        {/* Scanline halus */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.15]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, rgba(255,255,255,0.4) 0px, rgba(255,255,255,0.4) 1px, transparent 1px, transparent 3px)",
          }}
        />
        {/* Crosshair tengah */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-px w-4 -translate-x-1/2 -translate-y-1/2 bg-white/45" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-white/45" />

        <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-1.5 py-0.5 font-mono text-label font-bold uppercase tracking-wider text-white/90">
          <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-high" />
          Live
        </span>
        {/* Ajakan: masuk ke dalam gerbong */}
        <span className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1 rounded-full bg-accent px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-on-accent shadow-lg transition group-hover:brightness-110">
          <ScanLine size={11} /> Buka Lab Kamera AI
        </span>
        <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-1.5 py-0.5 font-mono text-label text-white/80">
          <Signal size={9} /> 100%
        </span>
      </div>

      <div className="flex items-center justify-between gap-1 px-2 py-1.5">
        <span className="flex items-center gap-1 font-mono text-label uppercase tracking-wider text-white/70">
          <Camera size={10} /> CAM 01 · G{String(car.carId).padStart(2, "0")}
        </span>
        <span className="flex items-center gap-1 font-mono text-label font-bold" style={{ color }}>
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
          {locked ? "Tidak pasti · tidak disarankan" : `${percent(car.occupancyRatio)} ${DENSITY_LABEL[car.densityIndicator]}`}
        </span>
      </div>
    </button>
  );
}
