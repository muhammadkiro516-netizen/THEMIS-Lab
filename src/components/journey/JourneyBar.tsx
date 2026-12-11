import { DoorOpen, Hand, Info, Radar, Sparkles } from "lucide-react";
import { useJourney, type Speed } from "@/store/useJourney";
import { PHASE_LABEL, segmentProgress, type JourneyPhase } from "@/engine/journey";
import { stationAt } from "@/engine/stations";
import { mmss } from "@/lib/format";
import { cn } from "@/lib/cn";

const PHASE_ICON: Record<JourneyPhase, typeof Radar> = {
  DEPARTING: Radar,
  RUNNING: Sparkles,
  APPROACH: Hand,
  DWELL: DoorOpen,
};

/** Gaya chip per fase: aktif = oranye sinyal, diam = abu tenang. Selalu ikon + teks. */
const PHASE_STYLE: Record<JourneyPhase, string> = {
  DEPARTING: "bg-tint text-primary",
  RUNNING: "bg-accent text-on-accent",
  APPROACH: "bg-ink text-white",
  DWELL: "bg-ink text-white",
};

const SPEEDS: Speed[] = [1, 6, 20];

/**
 * Indikator fase perjalanan — selalu terlihat di header dasbor.
 * "{A} → {B}", garis progres, chip fase (ikon + teks), hitung mundur, kecepatan demo.
 */
export function JourneyBar({ className, compact = false }: { className?: string; compact?: boolean }) {
  const phase = useJourney((s) => s.j.phase);
  const fromIndex = useJourney((s) => s.j.fromIndex);
  const toIndex = useJourney((s) => s.j.toIndex);
  const tta = useJourney((s) => Math.ceil(s.j.timeToArrival));
  const dwellLeft = useJourney((s) => Math.ceil(Math.max(0, s.j.dwellTarget - s.j.phaseElapsed)));
  const progress = useJourney((s) => segmentProgress(s.j));
  const speed = useJourney((s) => s.speed);
  const setSpeed = useJourney((s) => s.setSpeed);
  const Icon = PHASE_ICON[phase];
  const from = stationAt(fromIndex).name;
  const to = stationAt(toIndex).name;

  return (
    <div
      className={cn("flex min-w-0 items-center gap-2.5", className)}
      data-tour="journey"
      aria-label={`Perjalanan ${from} ke ${to}. ${PHASE_LABEL[phase]}.`}
    >
      <div className="min-w-0">
        <div className="flex items-baseline gap-1.5 whitespace-nowrap text-[14px] font-bold leading-tight text-ink">
          <span className="truncate">{phase === "DWELL" ? to : from}</span>
          {phase !== "DWELL" && (
            <>
              <span className="text-faint">→</span>
              <span className="truncate">{to}</span>
            </>
          )}
        </div>
        <div className="mt-1 h-1 w-full min-w-[110px] overflow-hidden rounded-full bg-tint">
          <div
            className="h-full origin-left rounded-full bg-primary transition-transform duration-200 ease-out"
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      </div>
      <span
        role="status"
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-[13px] font-bold transition-colors duration-200",
          PHASE_STYLE[phase],
        )}
      >
        <Icon size={14} aria-hidden />
        {compact ? PHASE_LABEL[phase].split(" · ")[0] : PHASE_LABEL[phase]}
      </span>
      <span className="tnum shrink-0 whitespace-nowrap font-mono text-[13px] font-semibold text-ink">
        {phase === "DWELL" ? `Berangkat ${mmss(dwellLeft)}` : `Tiba ${mmss(tta)}`}
      </span>
      <span
        tabIndex={0}
        className="tip inline-grid h-5 w-5 shrink-0 cursor-help place-items-center rounded-full text-faint hover:text-ink"
        aria-label="Kenapa diam? Saran tidak diberikan saat kereta mendekat atau berhenti, supaya penumpang tidak berpindah di peron dan waktu berhenti tidak bertambah."
      >
        <Info size={14} />
        <span className="tip-bubble rounded-[8px] bg-ink px-2.5 py-2 text-left text-[12.5px] font-medium leading-snug text-white shadow-xl">
          <b>Kenapa diam?</b> Saran tidak diberikan saat kereta mendekat atau berhenti, supaya penumpang tidak
          berpindah di peron dan waktu berhenti tidak bertambah.
        </span>
      </span>
      <div className="flex shrink-0 rounded-[8px] bg-tint p-0.5" role="group" aria-label="Kecepatan simulasi">
        {SPEEDS.map((sp) => (
          <button
            key={sp}
            onClick={() => setSpeed(sp)}
            aria-pressed={speed === sp}
            title={`Kecepatan simulasi ${sp}×`}
            className={cn(
              "rounded-[6px] px-1.5 py-0.5 font-mono text-[12px] font-semibold transition-colors duration-150",
              speed === sp ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            {sp}×
          </button>
        ))}
      </div>
    </div>
  );
}
