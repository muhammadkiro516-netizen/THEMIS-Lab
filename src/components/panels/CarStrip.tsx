import { Female } from "@/components/icons/Female";
import { useThemisStore } from "@/store/useThemisStore";
import { DENSITY_COLOR, DENSITY_TEXT, percent } from "@/lib/format";
import { StatusGlyph } from "@/components/ui/StatusGlyph";
import { levelFor } from "@/engine/platformCue";
import { WOMEN_CARS } from "@/lib/constants";
import { cn } from "@/lib/cn";

/** Deret 10 gerbong di bawah viewport — cara kedua (selain 3D) memilih gerbong. */
export function CarStrip() {
  const cars = useThemisStore((s) => s.cars);
  const selectedCarId = useThemisStore((s) => s.selectedCarId);
  const hoveredCarId = useThemisStore((s) => s.hoveredCarId);
  const selectCar = useThemisStore((s) => s.selectCar);
  const hoverCar = useThemisStore((s) => s.hoverCar);
  const redistribution = useThemisStore((s) => s.redistribution);

  return (
    <div className="card rounded-xl p-1.5" data-tour="strip">
      <div className="scrollbar-slim flex items-stretch gap-1.5 overflow-x-auto pt-2.5">
        {cars.map((car) => {
          const color = DENSITY_COLOR[car.densityIndicator];
          const textColor = DENSITY_TEXT[car.densityIndicator];
          const selected = selectedCarId === car.carId;
          const active = selected || hoveredCarId === car.carId;
          const isSource = redistribution?.fromCarId === car.carId;
          const isTarget = redistribution?.toCarId === car.carId;
          return (
            <button
              key={car.carId}
              onClick={() => selectCar(selected ? null : car.carId)}
              onMouseEnter={() => hoverCar(car.carId)}
              onMouseLeave={() => hoverCar(null)}
              aria-pressed={selected}
              className={cn(
                "relative min-w-[96px] flex-1 rounded-xl border-2 bg-white px-2 py-1.5 text-left transition-colors duration-150",
                selected ? "border-primary" : active ? "border-primary/30" : "border-transparent hover:bg-canvas",
                isSource && !selected && "border-high/60",
                isTarget && !selected && "border-low/60",
              )}
            >
              <div className="flex items-center justify-between gap-1 whitespace-nowrap text-label text-muted">
                <span>Gerbong {car.carId}</span>
                {WOMEN_CARS.has(car.carId) && <Female className="h-3 w-3 text-primary" />}
              </div>
              <div className="num text-[20px] leading-tight" style={{ color: textColor }}>
                {percent(car.occupancyRatio)}
              </div>
              <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-tint">
                <div className="h-full origin-left rounded-full transition-transform duration-500 ease-out" style={{ transform: `scaleX(${Math.min(1, car.occupancyRatio)})`, background: color }} />
              </div>
              <StatusGlyph level={levelFor(car.occupancyRatio)} size="xs" className="mt-1" />
              {(isSource || isTarget) && (
                <span
                  className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 text-label font-semibold text-on-accent"
                  style={{ background: isSource ? DENSITY_COLOR.RED : DENSITY_COLOR.GREEN }}
                >
                  {isSource ? "Padat" : "Tujuan"}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
