import { DENSITY_COLOR, DENSITY_TEXT } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { DensityIndicator } from "@/types";

const levelOf = (o: number): DensityIndicator => (o > 0.7 ? "RED" : o >= 0.4 ? "YELLOW" : "GREEN");

/** Deret 10 gerbong sebagai batang okupansi — visual data sederhana untuk landing. */
export function TrainStrip({ values, className }: { values: number[]; className?: string }) {
  return (
    <div className={cn("flex h-full items-end gap-1.5 sm:gap-2", className)}>
      {values.map((v, i) => {
        const color = DENSITY_COLOR[levelOf(v)];
        return (
          <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
            <span className="tnum text-label font-medium" style={{ color: DENSITY_TEXT[levelOf(v)] }}>
              {Math.round(v * 100)}
            </span>
            <div className="relative w-full flex-1 overflow-hidden rounded-lg bg-tint">
              <div
                className="absolute inset-x-0 bottom-0 rounded-lg transition-all duration-700"
                style={{ height: `${v * 100}%`, background: color }}
              />
            </div>
            <span className="tnum text-label text-faint">{i + 1}</span>
          </div>
        );
      })}
    </div>
  );
}
