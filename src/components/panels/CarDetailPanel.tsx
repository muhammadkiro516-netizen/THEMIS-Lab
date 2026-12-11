import { MousePointerClick, ScanLine, X, DoorOpen, DoorClosed, HeartPulse, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { useThemisStore, useSelectedCar } from "@/store/useThemisStore";
import { DENSITY_COLOR, DENSITY_TEXT, DENSITY_LABEL, UNSURE_COLOR, percent } from "@/lib/format";
import { isLocked } from "@/engine/platformCue";
import { StatusGlyph } from "@/components/ui/StatusGlyph";
import { riskLabel } from "@/engine/risk";
import { ACTION_LABEL } from "@/engine/cales";
import { MiniBar, StatusPill } from "@/components/ui/KpiCard";
import { BRAND } from "@/lib/theme";
import { useCabinLab } from "@/cabin/useCabinLab";

export function CarDetailPanel() {
  const car = useSelectedCar();
  const doorStates = useThemisStore((s) => s.doorStates);
  const cales = useThemisStore((s) => s.cales);
  const selectCar = useThemisStore((s) => s.selectCar);
  const openLab = useCabinLab((s) => s.openLab);
  const saturated = useThemisStore((s) => s.saturated);

  if (!car) {
    return (
      <div className="flex flex-col items-center rounded-xl bg-canvas px-4 py-8 text-center">
        <MousePointerClick size={22} className="text-primary" />
        <p className="mt-3 text-body font-semibold text-ink">Belum ada gerbong dipilih</p>
        <p className="mt-1 text-label text-muted">Klik gerbong di tampilan 3D atau di deret gerbong di bawahnya.</p>
      </div>
    );
  }

  const locked = isLocked(car.occupancyRatio, saturated[car.carId]);
  const color = locked ? UNSURE_COLOR : DENSITY_COLOR[car.densityIndicator];
  const textColor = DENSITY_TEXT[car.densityIndicator];
  const door = doorStates[car.carId];
  const c = cales[car.carId];
  const doorOpen = door?.doorAction === "OPEN_MIDDLE";

  return (
    <motion.div
      key={car.carId}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="rounded-xl border border-line bg-white"
    >
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          <span className="text-label font-semibold text-ink">
            Gerbong {car.carId}
          </span>
        </div>
        <button
          onClick={() => selectCar(null)}
          className="rounded-lg p-1 text-faint transition hover:bg-tint hover:text-ink"
        >
          <X size={14} />
        </button>
      </header>

      <div className="space-y-3 px-4 py-3">
        {locked ? (
          <StatusGlyph level={null} locked note size="md" />
        ) : (
        <div className="flex items-end justify-between">
          <div>
            <div className="num text-display leading-none" style={{ color: textColor }}>
              {percent(car.occupancyRatio)}
            </div>
            <div className="mt-1 text-label text-muted">
              {car.passengers} / {car.capacity} penumpang · {percent(car.freeSpaceRatio)} ruang lega
            </div>
          </div>
          <StatusPill label={DENSITY_LABEL[car.densityIndicator]} color={color} pulse={car.densityIndicator === "RED"} />
        </div>
        )}

        <div className="grid grid-cols-2 gap-2 text-label">
          <Stat label="Skor okupansi spasial" value={percent(car.spatialOccupancyScore)} />
          <Stat
            label="Risiko"
            value={`${riskLabel(car.riskScore)} (${car.riskScore.toFixed(1)})`}
            color={car.riskScore > 0.6 ? DENSITY_TEXT.RED : car.riskScore > 0.3 ? DENSITY_TEXT.YELLOW : DENSITY_TEXT.GREEN}
          />
          <Stat
            label="Prediksi 15 menit"
            value={`${percent(car.prediction.predictedOccupancyRatio)} · ${car.prediction.confidence}`}
            icon={
              car.prediction.trend === "increasing" ? (
                <TrendingUp size={11} />
              ) : car.prediction.trend === "decreasing" ? (
                <TrendingDown size={11} />
              ) : (
                <Minus size={11} />
              )
            }
          />
          <Stat label="Kamera" value={`${car.cameraId} · active`} color={DENSITY_TEXT.GREEN} />
        </div>

        <button
          onClick={() => openLab(car.carId)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-label font-semibold text-white transition hover:brightness-110"
        >
          <ScanLine size={14} /> Lihat kamera &amp; AI di dalam gerbong {car.carId}
        </button>

        <div>
          <div className="mb-1 flex items-center justify-between text-label uppercase tracking-wider text-faint">
            <span>Okupansi</span>
            <span>{car.floorAreaM2} m² lantai</span>
          </div>
          <MiniBar value={car.occupancyRatio} color={color} />
        </div>

        {door && (
          <div className="flex items-center justify-between rounded-xl border border-line bg-canvas px-3 py-2">
            <span className="flex items-center gap-2 text-label text-muted">
              {doorOpen ? <DoorOpen size={13} className="text-primary" /> : <DoorClosed size={13} />}
              {doorOpen ? "Pintu tengah TERBUKA" : "Pintu tertutup"}
            </span>
            <span className="text-label text-faint">{door.reason}</span>
          </div>
        )}

        {c && (
          <div className="rounded-xl border border-line bg-canvas px-3 py-2">
            <div className="mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-label font-bold uppercase tracking-wider text-faint">
                <HeartPulse size={12} /> CALES · kesehatan bogie
              </span>
              <StatusPill
                label={c.status}
                color={
                  c.status === "GREEN" ? DENSITY_COLOR.GREEN : c.status === "YELLOW" ? DENSITY_COLOR.YELLOW : c.status === "ORANGE" ? BRAND.accent : DENSITY_COLOR.RED
                }
              />
            </div>
            <div className="grid grid-cols-3 gap-2 text-label text-muted">
              <Stat label="Health index" value={c.healthIndex.toFixed(1)} />
              <Stat label="Skor" value={c.calesScore.toFixed(2)} />
              <Stat label="Prioritas" value={`#${c.inspectionPriority}`} />
            </div>
            <p className="mt-1.5 text-label text-faint">
              {ACTION_LABEL[c.recommendedAction] ?? c.recommendedAction} · RUL wheel flange{" "}
              {c.rul.wheelFlangeRul} bulan
            </p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function Stat({
  label,
  value,
  color,
  icon,
}: {
  label: string;
  value: string;
  color?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-lg bg-canvas px-2.5 py-2">
      <div className="flex items-center gap-1 text-label uppercase tracking-wider text-faint">
        {icon}
        {label}
      </div>
      <div className="mt-0.5 font-mono text-label font-semibold" style={{ color: color ?? BRAND.ink }}>
        {value}
      </div>
    </div>
  );
}
