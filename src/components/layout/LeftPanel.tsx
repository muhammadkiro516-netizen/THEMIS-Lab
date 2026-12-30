import { tt } from "@/lib/lang";
import { Activity, MapPin, TrainFront } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { KpiCard } from "@/components/ui/KpiCard";
import { OccupancyChart } from "@/components/panels/OccupancyChart";
import { CountUp } from "@/components/ext/reactbits/CountUp";
import { DENSITY_TEXT, dec } from "@/lib/format";
import { useStation, useTrainSummary } from "@/store/useThemisStore";
import { useJourney } from "@/store/useJourney";
import { TOTAL_CAMERAS } from "@/lib/constants";
import { cn } from "@/lib/cn";

/** Ringkasan kondisi kereta: angka kunci + tren. */
export function StatusContent() {
  const summary = useTrainSummary();
  const station = useStation();
  const nextStation = useJourney((s) => s.nextStation);
  const direction = useJourney((s) => s.j.direction);

  return (
    <>
      <Panel title="Kondisi kereta" icon={<TrainFront size={16} />}>
        <div className="grid grid-cols-2 gap-2">
          <KpiCard
            label="Rata-rata terisi"
            value={<CountUp to={summary.avgOccupancy * 100} from={summary.avgOccupancy * 100} suffix="%" duration={0.8} />}
          />
          <KpiCard
            label="Penumpang"
            value={<CountUp to={summary.totalPassengers} from={summary.totalPassengers} duration={0.8} />}
            sub="dari 2.000 kursi+berdiri"
          />
          <KpiCard
            label="Gerbong padat"
            value={`${summary.redCars} dari 10`}
            color={summary.redCars > 0 ? DENSITY_TEXT.RED : undefined}
            sub={`${summary.yellowCars} sedang · ${summary.greenCars} lega`}
          />
          <KpiCard label="Kamera aktif" value={`${summary.camerasOnline}/${TOTAL_CAMERAS}`} sub="4 per gerbong" />
        </div>

        <div className="mt-3 flex items-center justify-between rounded-xl bg-canvas px-3 py-2.5">
          <div className="flex items-center gap-2">
            <MapPin size={16} className="text-primary" />
            <div>
              <div className="text-body font-semibold text-ink">{station.name}</div>
              <div className="text-label text-faint">{dec(station.distanceKm, 1)} km, {tt("ke", "to")} {direction > 0 ? "Bogor" : "Jakarta Kota"}</div>
            </div>
          </div>
          <button
            onClick={nextStation}
            className="rounded-full border border-line bg-white px-3 py-1.5 text-label font-semibold text-primary transition hover:border-primary/30"
          >
            Berikutnya →
          </button>
        </div>
      </Panel>

      <Panel title="Rata-rata keterisian" icon={<Activity size={16} />} bodyClassName="px-2 py-2">
        <OccupancyChart />
      </Panel>
    </>
  );
}

export function LeftPanel({ className }: { className?: string }) {
  return (
    <aside className={cn("scrollbar-slim flex w-full shrink-0 flex-col gap-2.5 lg:w-[300px] lg:overflow-y-auto lg:pb-3 lg:pr-1", className)}>
      <StatusContent />
    </aside>
  );
}
