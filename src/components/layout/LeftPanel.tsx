import { Activity, MapPin, TrainFront } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { KpiCard } from "@/components/ui/KpiCard";
import { OccupancyChart } from "@/components/panels/OccupancyChart";
import { CountUp } from "@/components/ext/reactbits/CountUp";
import { dec } from "@/lib/format";
import { useStation, useThemisStore, useTrainSummary } from "@/store/useThemisStore";
import { isLocked, levelFor } from "@/engine/platformCue";
import { useJourney } from "@/store/useJourney";
import { TOTAL_CAMERAS } from "@/lib/constants";
import { cn } from "@/lib/cn";

/** Ringkasan kondisi kereta: angka kunci + tren. */
export function StatusContent() {
  const summary = useTrainSummary();
  // Hitungan status sama dengan yang tampil di gerbong: terkunci = "Tidak pasti · tidak disarankan".
  const counts = useThemisStore((s) => {
    let locked = 0;
    let sedang = 0;
    let lega = 0;
    for (const c of s.cars) {
      if (isLocked(c.occupancyRatio, s.saturated[c.carId])) locked++;
      else if (levelFor(c.occupancyRatio) === 1) lega++;
      else sedang++;
    }
    return `${locked}|${sedang}|${lega}`;
  }).split("|").map(Number);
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
            label="Tidak disarankan"
            value={`${counts[0]} dari 10`}
            color={counts[0] > 0 ? "#5B6478" : undefined}
            sub={`${counts[1]} sedang · ${counts[2]} lega`}
          />
          <KpiCard label="Kamera aktif" value={`${summary.camerasOnline}/${TOTAL_CAMERAS}`} sub="4 per gerbong" />
        </div>

        <div className="mt-3 flex items-center justify-between rounded-xl bg-canvas px-3 py-2.5">
          <div className="flex items-center gap-2">
            <MapPin size={16} className="text-primary" />
            <div>
              <div className="text-body font-semibold text-ink">{station.name}</div>
              <div className="text-label text-faint">{dec(station.distanceKm, 1)} km · arah {direction > 0 ? "Bogor" : "Jakarta Kota"}</div>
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
