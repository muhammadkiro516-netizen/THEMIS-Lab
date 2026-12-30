import { ArrowRight, CheckCircle2, Crosshair, Hand, Maximize2, ScanLine } from "lucide-react";
import { useCabinLab } from "@/cabin/useCabinLab";
import { AnimatePresence, motion } from "motion/react";
import { useThemisStore } from "@/store/useThemisStore";
import { DENSITY_TEXT, passengersToMove, percent } from "@/lib/format";
import { LOCKED_NOTE, isLocked } from "@/engine/platformCue";
import { cn } from "@/lib/cn";
import { useAdviceGate } from "@/store/useJourney";
import { HoldCard } from "@/components/panels/HoldCard";
import { tt, useLang } from "@/lib/lang";

/**
 * Satu kalimat yang menjawab "apa yang harus dilakukan sekarang?" —
 * nilai utama THEMIS, selalu terlihat tepat di atas tampilan 3D.
 */
export function InsightBar({ className }: { className?: string }) {
  useLang();
  const r = useThemisStore((s) => s.redistribution);
  const focusRecommendation = useThemisStore((s) => s.focusRecommendation);
  const focusCamera = useThemisStore((s) => s.focusCamera);
  const setPanelTab = useThemisStore((s) => s.setPanelTab);
  const openLab = useCabinLab((s) => s.openLab);
  const gate = useAdviceGate();
  const sat = useThemisStore((s) => s.saturated);
  const lockedCount = useThemisStore((s) => s.cars.filter((c) => isLocked(s.saturated[c.carId])).length);
  const full = useThemisStore((s) => !s.redistribution && s.cars.some((c) => c.occupancyRatio > 0.7));
  const key = !gate.allowed ? "hold" : r ? `${r.fromCarId}-${r.toCarId}` : lockedCount > 0 ? `lock-${lockedCount}` : full ? "full" : "ok";

  if (!gate.allowed) {
    return (
      <div className={cn("card flex flex-col gap-2 rounded-xl px-2 py-2 sm:flex-row sm:items-center", className)} data-tour="insight">
        <HoldCard className="flex-1 bg-transparent py-1.5" />
        {r && (
          <button
            onClick={() => openLab(r.fromCarId)}
            className="btn-signal mr-2 inline-flex shrink-0 items-center gap-1.5 self-start rounded-[10px] px-3.5 py-2 text-label sm:self-center"
          >
            <ScanLine size={14} /> {tt("Lihat di kamera", "See it in the camera")}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "card flex flex-col gap-3 rounded-xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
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
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="flex min-w-0 items-start gap-3"
          data-no-i18n
        >
          {r ? (
            <>
              <span className="mt-0.5 flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-label font-semibold text-on-accent">
                {tt("Saran", "Advice")}
              </span>
              <p className="text-body text-ink">
                {isLocked(sat[r.fromCarId]) ? (
                  <>
                    <b className="text-muted">{tt("Gerbong", "Car")} {r.fromCarId}</b> {tt("penuh, angka persisnya tidak pasti.", "is full, the exact number is uncertain.")}{" "}
                  </>
                ) : (
                  <>
                    <b style={{ color: DENSITY_TEXT.RED }}>{tt("Gerbong", "Car")} {r.fromCarId}</b> {tt("terlalu padat", "is too full")} ({percent(r.fromOccupancy)}).{" "}
                  </>
                )}
                {tt(`Arahkan ±${passengersToMove(r.fromOccupancy, r.toOccupancy)} orang yang baru masuk peron ke`, `Guide about ${passengersToMove(r.fromOccupancy, r.toOccupancy)} people just entering the platform to`)}{" "}
                <b style={{ color: DENSITY_TEXT.GREEN }}>{tt("Gerbong", "car")} {r.toCarId}</b> ({percent(r.toOccupancy)}).
              </p>
            </>
          ) : full ? (
            <>
              <Hand size={20} className="mt-0.5 shrink-0 text-high" />
              <p className="text-body text-ink">
                <b>{tt("Tidak ada gerbong yang cukup lega.", "No car has enough room.")}</b>{" "}
                <span className="text-muted">{tt("Tetap di tempat. Tambah petugas di peron dan tawarkan kereta berikutnya.", "Stay in place. Add platform staff and offer the next train.")}</span>
              </p>
            </>
          ) : lockedCount > 0 ? (
            <>
              <span className="mt-0.5 flex shrink-0 items-center gap-1 rounded-full bg-[#8A93A8] px-2 py-0.5 text-label font-semibold text-white">
                Tidak pasti
              </span>
              <p className="text-body text-ink">
                {lockedCount} gerbong tidak pasti · tidak disarankan ({LOCKED_NOTE}).{" "}
                <span className="text-muted">Belum ada gerbong lega yang bisa disarankan.</span>
              </p>
            </>
          ) : (
            <>
              <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-low-ink" />
              <p className="text-body text-ink">
                {tt("Semua gerbong masih nyaman.", "Every car is comfortable.")} <span className="text-muted">{tt("Tidak ada yang perlu dipindah.", "Nobody needs to move.")}</span>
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
              className="hidden xl:inline-flex items-center gap-1.5 rounded-[10px] bg-primary px-3.5 py-2 text-label font-semibold text-white transition-transform duration-150 hover:-translate-y-px active:translate-y-px"
            >
              <Crosshair size={14} /> Fokus di 3D
            </button>
            <button
              onClick={() => openLab(r.fromCarId)}
              className="bg-tint font-semibold text-primary inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-label"
            >
              <ScanLine size={14} /> Lihat di kamera
            </button>
            <button
              onClick={() => setPanelTab("reko")}
              className="inline-flex lg:hidden items-center gap-1 rounded-[10px] bg-tint px-3.5 py-2 text-label font-semibold text-primary transition-transform duration-150 hover:-translate-y-px active:translate-y-px"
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
