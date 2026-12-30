import { DENSITY_COLOR, DENSITY_TEXT, DENSITY_LABEL, UNSURE_COLOR, percent } from "@/lib/format";
import { LOCKED_NOTE, LOCKED_TEXT } from "@/engine/platformCue";
import { WOMEN_CARS } from "@/lib/constants";
import { cn } from "@/lib/cn";
import type { CarOccupancy } from "@/types";

interface Props {
  car: CarOccupancy;
  role: "source" | "target" | null;
  expanded: boolean;
  /** Terkunci pengaman saturasi: tanpa angka, warna tidak pasti. */
  locked?: boolean;
}

/**
 * Label gerbong di atas model 3D.
 * - Ringkas : nomor + titik status + persen (semua gerbong, tidak ramai).
 * - Lengkap : nama, status, bar okupansi, dan peran dalam rekomendasi
 *             (gerbong terpilih / di-hover / sumber / tujuan).
 */
export function CarLabel({ car, role, expanded, locked = false }: Props) {
  const color = locked ? UNSURE_COLOR : DENSITY_COLOR[car.densityIndicator];
  const textColor = locked ? "#5B6478" : DENSITY_TEXT[car.densityIndicator];
  const women = WOMEN_CARS.has(car.carId);

  if (!expanded) {
    return (
      <div className={cn("flex items-center gap-1.5 whitespace-nowrap rounded-full border bg-white/95 py-0.5 pl-1 pr-2 tnum text-label font-medium text-ink shadow-card", role === "source" ? "border-2 border-high" : role === "target" ? "border-2 border-low" : "border-line")}>
        <span
          className="flex h-5 w-5 items-center justify-center rounded-full text-white"
          style={{ background: color }}
        >
          {car.carId}
        </span>
        {locked ? "tidak pasti" : percent(car.occupancyRatio)}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "w-40 whitespace-nowrap rounded-xl border-2 bg-white px-3 py-2 text-left shadow-float",
        role === "source" && "border-high",
        role === "target" && "border-low",
        role == null && "border-line",
      )}
    >
      {role && (
        <div
          className="mb-1 inline-flex rounded-full px-2 py-0.5 tnum text-label font-medium text-on-accent"
          style={{ background: role === "source" ? DENSITY_COLOR.RED : DENSITY_COLOR.GREEN }}
        >
          {role === "source" ? (locked ? "Asal · tidak disarankan" : "Terlalu padat") : "Tujuan pindah"}
        </div>
      )}
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-display text-body font-bold text-ink">
          Gerbong {car.carId}
          {women && <span className="ml-1 text-label font-medium text-primary">· Wanita</span>}
        </span>
      </div>
      {locked ? (
        <div className="mt-0.5 whitespace-normal text-label leading-tight">
          <div className="font-semibold" style={{ color: textColor }}>{LOCKED_TEXT}</div>
          <div className="text-[11px] text-muted">{LOCKED_NOTE}</div>
        </div>
      ) : (
        <>
          <div className="mt-0.5 flex items-center justify-between text-label">
            <span className="font-semibold" style={{ color: textColor }}>
              {DENSITY_LABEL[car.densityIndicator]}
            </span>
            <span className="tnum text-ink">{percent(car.occupancyRatio)}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-tint">
            <div className="h-full rounded-full" style={{ width: `${car.occupancyRatio * 100}%`, background: color }} />
          </div>
        </>
      )}
    </div>
  );
}
