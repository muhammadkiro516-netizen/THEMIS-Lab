import { ArrowRight, CheckCircle2, Crosshair, Maximize2, ScanLine } from "lucide-react";
import { useCabinLab } from "@/cabin/useCabinLab";
import { AnimatePresence, motion } from "motion/react";
import { useThemisStore } from "@/store/useThemisStore";
import { DENSITY_COLOR, passengersToMove, percent } from "@/lib/format";
import { cn } from "@/lib/cn";

/**
 * Satu kalimat yang menjawab "apa yang harus dilakukan sekarang?" —
 * nilai utama THEMIS, selalu terlihat tepat di atas tampilan 3D.
 */
export function InsightBar({ className }: { className?: string }) {
  const r = useThemisStore((s) => s.redistribution);
  const focusRecommendation = useThemisStore((s) => s.focusRecommendation);
  const focusCamera = useThemisStore((s) => s.focusCamera);
  const setPanelTab = useThemisStore((s) => s.setPanelTab);
  const openLab = useCabinLab((s) => s.openLab);
  const key = r ? `${r.fromCarId}-${r.toCarId}` : "ok";

  return (
    <div
      className={cn(
        "card flex flex-col gap-3 rounded-2xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
        r && "border-accent/40",
        className,
      )}
      data-tour="insight"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={key}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2 }}
          className="flex min-w-0 items-start gap-3"
        >
          {r ? (
            <>
              <span className="mt-0.5 flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-label font-semibold text-white">
                Saran
              </span>
              <p className="text-body text-ink">
                <b style={{ color: DENSITY_COLOR.RED }}>Gerbong {r.fromCarId}</b> terlalu padat ({percent(r.fromOccupancy)}).{" "}
                Arahkan ±{passengersToMove(r.fromOccupancy, r.toOccupancy)} penumpang ke{" "}
                <b style={{ color: DENSITY_COLOR.GREEN }}>Gerbong {r.toCarId}</b> ({percent(r.toOccupancy)}).
              </p>
            </>
          ) : (
            <>
              <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-low" />
              <p className="text-body text-ink">
                Semua gerbong dalam batas nyaman — <span className="text-muted">tidak perlu ada perpindahan penumpang.</span>
              </p>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="flex shrink-0 gap-2">
        {r ? (
          <>
            <button
              onClick={focusRecommendation}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-label font-semibold text-white transition hover:brightness-105"
            >
              <Crosshair size={14} /> Fokus di 3D
            </button>
            <button
              onClick={() => openLab(r.fromCarId)}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-label font-semibold text-white transition hover:brightness-110"
            >
              <ScanLine size={14} /> Lihat di kamera
            </button>
            <button
              onClick={() => setPanelTab("reko")}
              className="inline-flex items-center gap-1 rounded-full border border-line px-3.5 py-2 text-label font-semibold text-primary transition hover:border-primary/30"
            >
              Alternatif <ArrowRight size={14} />
            </button>
          </>
        ) : (
          <button
            onClick={() => focusCamera({ kind: "default" })}
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-label font-semibold text-primary transition hover:border-primary/30"
          >
            <Maximize2 size={14} /> Lihat seluruh kereta
          </button>
        )}
      </div>
    </div>
  );
}
