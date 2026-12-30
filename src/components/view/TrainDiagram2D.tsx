import { tt } from "@/lib/lang";
import { ArrowLeft, ArrowRight, Footprints } from "lucide-react";
import { useThemisStore } from "@/store/useThemisStore";
import { useAdviceGate, useJourney } from "@/store/useJourney";
import { DENSITY_COLOR, DENSITY_TEXT, UNSURE_COLOR, passengersToMove, percent } from "@/lib/format";
import { WOMEN_CARS } from "@/lib/constants";
import { StatusGlyph } from "@/components/ui/StatusGlyph";
import { HoldCard } from "@/components/panels/HoldCard";
import { LOCKED_NOTE, LOCKED_TEXT, cueFor } from "@/engine/platformCue";
import { stationAt } from "@/engine/stations";
import { cn } from "@/lib/cn";

/**
 * Tampilan 2D Petugas (bawaan) — paling cepat dibaca:
 * deret 10 gerbong besar dengan empat penanda status, panah saran (hanya
 * saat kereta berjalan), dan posisi tangga di stasiun berikutnya.
 */
export function TrainDiagram2D({ test = false }: { test?: boolean } = {}) {
  const cars = useThemisStore((s) => s.cars);
  const conf = useThemisStore((s) => s.confidence);
  const sat = useThemisStore((s) => s.saturated);
  const redistribution = useThemisStore((s) => s.redistribution);
  const selectedCarId = useThemisStore((s) => s.selectedCarId);
  const selectCar = useThemisStore((s) => s.selectCar);
  const toIndex = useJourney((s) => s.j.toIndex);
  const gate = useAdviceGate();
  const next = stationAt(toIndex);
  const stairs = new Set(next.stairsAt ?? []);

  const r = gate.allowed && !test ? redistribution : null;
  const from = r?.fromCarId;
  const to = r?.toCarId;
  const centerPct = (carId: number) => ((carId - 0.5) / cars.length) * 100;

  return (
    <div className="scrollbar-slim h-full w-full overflow-auto bg-canvas p-3 pt-14 sm:p-4 sm:pt-14">
      <div className="mx-auto flex h-full min-h-[300px] min-w-[660px] max-w-[1180px] flex-col">
        {/* Jalur saran di atas deret */}
        <div className="relative h-[62px]">
          {test ? null : r && from != null && to != null ? (
            <AdviceArrow
              leftPct={Math.min(centerPct(from), centerPct(to))}
              widthPct={Math.abs(centerPct(to) - centerPct(from))}
              reversed={to < from}
              label={`±${passengersToMove(r.fromOccupancy, r.toOccupancy)} ${tt("penumpang", "riders")} · G${from} → G${to}`}
            />
          ) : !gate.allowed ? (
            <HoldCard className="mx-auto w-fit bg-white py-2 shadow-card" />
          ) : (
            <div className="pt-5 text-center text-[14px] text-muted">Penumpang tersebar merata. Tidak ada saran pindah.</div>
          )}
        </div>

        {/* Deret gerbong */}
        <div className="grid grid-cols-10 gap-1.5">
          {cars.map((car) => {
            const c = conf[car.carId] ?? 0.92;
            const cue = cueFor(car.occupancyRatio, c, { carId: car.carId, saturated: sat[car.carId] });
            const textColor = cue.level == null ? "#5B6478" : DENSITY_TEXT[car.densityIndicator];
            const color = cue.level == null ? UNSURE_COLOR : DENSITY_COLOR[car.densityIndicator];
            const isSelected = selectedCarId === car.carId;
            const isSource = from === car.carId;
            const isTarget = to === car.carId;
            return (
              <button
                key={car.carId}
                onClick={() => selectCar(isSelected ? null : car.carId)}
                aria-pressed={isSelected}
                aria-label={`Gerbong ${car.carId}${WOMEN_CARS.has(car.carId) ? ", khusus wanita" : ""}: ${
                  cue.locked ? `${LOCKED_TEXT}, ${LOCKED_NOTE}` : cue.percent == null ? "tidak pasti" : `${cue.percent} persen, ${cue.label}`
                }`}
                className={cn(
                  "relative flex min-w-0 flex-col items-center rounded-[12px] bg-white px-1 pb-3 pt-3 text-center shadow-card transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5",
                  isSelected && !test && "ring-2 ring-primary",
                  isSource && !isSelected && "ring-2 ring-high/70",
                  isTarget && !isSelected && "ring-2 ring-low/80",
                )}
              >
                <span className="absolute inset-x-3 top-0 h-[4px] rounded-b-full" style={{ background: color }} />
                {(isSource || isTarget) && (
                  <span
                    className="absolute -top-2.5 rounded-[5px] px-1.5 text-[12px] font-bold leading-snug text-on-accent"
                    style={{ background: isSource ? DENSITY_COLOR.RED : DENSITY_COLOR.GREEN }}
                  >
                    {isSource ? tt("Penuh", "Full") : tt("Ke sini", "Go here")}
                  </span>
                )}
                <span className="whitespace-nowrap text-[13px] font-semibold text-muted"><span className="hidden 2xl:inline">Gerbong </span><span className="2xl:hidden">G</span>{car.carId}</span>
                <span className="h-4 text-[11.5px] font-bold tracking-wide text-primary">{WOMEN_CARS.has(car.carId) ? tt("WANITA", "WOMEN") : ""}</span>
                {cue.locked ? (
                  <div className="mt-1 flex flex-col items-center text-center" data-locked>
                    <StatusGlyph level={null} size="md" layout="col" text={false} />
                    <span className="mt-1 text-[13px] font-bold leading-tight" style={{ color: "#5B6478" }}>
                      Tidak pasti
                    </span>
                    <span className="text-[11.5px] font-semibold leading-tight" style={{ color: "#5B6478" }}>
                      tidak disarankan
                    </span>
                    <span className="mt-1 hidden text-[10.5px] leading-tight text-faint lg:block">{LOCKED_NOTE}</span>
                  </div>
                ) : (
                  <>
                    <span className="num mt-0.5 text-[clamp(20px,2vw,34px)] leading-none" style={{ color: textColor }}>
                      {cue.percent == null ? "—" : percent(car.occupancyRatio)}
                    </span>
                    <StatusGlyph level={cue.level} size="md" layout="col" className="mt-2" />
                  </>
                )}
                <div className="mt-2 h-1.5 w-[80%] overflow-hidden rounded-full bg-tint">
                  <div
                    className="h-full origin-left rounded-full transition-transform duration-500 ease-out"
                    style={{ transform: `scaleX(${cue.level == null ? 0 : Math.min(1, car.occupancyRatio)})`, background: color }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {!test && (<>
        {/* Peron stasiun berikutnya: posisi tangga */}
        <div className="mt-2 grid grid-cols-10 gap-1.5" aria-label={tt(`Posisi tangga di ${next.name}`, `Stairs at ${next.name}`)}>
          {cars.map((car) => (
            <div key={car.carId} className="flex h-7 items-center justify-center">
              {stairs.has(car.carId) && (
                <span className="inline-flex items-center gap-1 rounded-[6px] bg-ink px-1.5 py-0.5 text-[12px] font-semibold text-white">
                  <Footprints size={12} aria-hidden /> {tt("tangga", "stairs")}
                </span>
              )}
            </div>
          ))}
        </div>
        <div className="h-[3px] rounded-full bg-safety/70" />
        <div className="mt-1.5 flex items-center justify-between text-[13px] text-muted">
          <span>
            {tt("Peron", "Platform")} <b className="text-ink">{next.name}</b> · {tt("posisi tangga perkiraan", "stair positions are estimates")}
          </span>
          <span>{tt("Gerbong wanita: 1 dan 10 · data simulasi", "Women-only cars: 1 and 10 · simulated data")}</span>
        </div>
        </>)}
      </div>
    </div>
  );
}

/** Panah saran dari gerbong asal ke tujuan, berisi "±N penumpang". */
function AdviceArrow({ leftPct, widthPct, reversed, label }: { leftPct: number; widthPct: number; reversed: boolean; label: string }) {
  return (
    <div className="absolute bottom-2" style={{ left: `${leftPct}%`, width: `${widthPct}%` }}>
      <div className="flex justify-center">
        <span className="mb-1 whitespace-nowrap rounded-[8px] bg-accent px-2.5 py-1 text-[13px] font-bold text-on-accent shadow-card">{label}</span>
      </div>
      <div className="relative h-[10px]">
        <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-accent" />
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="flow-run pointer-events-none absolute inset-0"
            style={{ animationDelay: `${i * 0.5}s`, animationDirection: reversed ? "reverse" : "normal" }}
          >
            <span className="absolute -left-1 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border-2 border-white bg-accent" />
          </span>
        ))}
        <span className={cn("absolute top-1/2 -translate-y-1/2 text-accent", reversed ? "-left-2" : "-right-2")}>
          {reversed ? <ArrowLeft size={16} strokeWidth={3} /> : <ArrowRight size={16} strokeWidth={3} />}
        </span>
      </div>
    </div>
  );
}
