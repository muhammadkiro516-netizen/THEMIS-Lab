import { ArrowRight, UserRound } from "lucide-react";
import { useThemisStore } from "@/store/useThemisStore";
import { useAdviceGate } from "@/store/useJourney";
import { DENSITY_TEXT, dec, passengersToMove } from "@/lib/format";
import { cn } from "@/lib/cn";
import { WOMEN_CARS } from "@/lib/constants";
import { isLocked } from "@/engine/platformCue";
import { HoldCard } from "@/components/panels/HoldCard";
import { AnnouncePanel } from "@/components/panels/AnnouncePanel";

/**
 * Daftar saran perpindahan + pengumuman.
 * Saran hanya tampil saat kereta BERJALAN (> 30 dtk sebelum stasiun).
 * Angka "skor" memakai satu rumus untuk semua pilihan, jadi selalu urut menurun;
 * keyakinan kamera ditampilkan terpisah.
 */
export function RecommendationPanel() {
  const recommendation = useThemisStore((s) => s.recommendation);
  const announcement = useThemisStore((s) => s.announcement);
  const cars = useThemisStore((s) => s.cars);
  const conf = useThemisStore((s) => s.confidence);
  const sat = useThemisStore((s) => s.saturated);
  const redistribution = useThemisStore((s) => s.redistribution);
  const focusCamera = useThemisStore((s) => s.focusCamera);
  const gate = useAdviceGate();

  if (!gate.allowed) {
    return (
      <div className="space-y-2">
        <HoldCard />
        <AnnouncePanel />
      </div>
    );
  }

  const items = [
    ...(redistribution
      ? [{ from: redistribution.fromCarId, to: redistribution.toCarId, score: redistribution.confidence, women: WOMEN_CARS.has(redistribution.toCarId) }]
      : []),
    ...(recommendation?.recommendations ?? []).map((r) => ({
      from: r.fromCarId,
      to: r.toCarId,
      score: r.score,
      women: r.isWomenPriority,
    })),
  ]
    .filter((it, i, arr) => arr.findIndex((o) => o.from === it.from && o.to === it.to) === i)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (items.length === 0) {
    return (
      <div className="space-y-2">
        <div className="rounded-xl bg-canvas px-4 py-4 text-body text-muted">
          Penumpang sudah tersebar merata. Tidak ada saran pindah saat ini.
        </div>
        <AnnouncePanel />
      </div>
    );
  }

  const occ = (id: number) => cars.find((c) => c.carId === id)?.occupancyRatio ?? 0;
  const camConf = (id: number) => conf[id] ?? 0.92;

  return (
    <div className="space-y-2">
      {items.map((r, i) => (
        <button
          key={`${r.from}-${r.to}`}
          onClick={() => focusCamera({ kind: "pair", from: r.from, to: r.to })}
          className={cn(
            "block w-full rounded-[12px] px-3.5 py-3 text-left transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-px hover:shadow-card",
            i === 0 ? "bg-white ring-2 ring-accent/60" : "bg-white",
          )}
        >
          <div className="flex items-center justify-between">
            <span className={cn("text-[13px] font-bold", i === 0 ? "text-accent-ink" : "text-muted")}>
              {i === 0 ? "Pilihan terbaik" : `Alternatif ${i}`}
            </span>
            {r.women && (
              <span className="flex items-center gap-1 rounded-full bg-tint px-2 py-0.5 text-label font-semibold text-primary">
                <UserRound size={11} /> Gerbong wanita
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2 font-display text-[17px] font-bold text-ink">
            <span style={isLocked(occ(r.from), sat[r.from]) ? { color: "#5B6478" } : { color: DENSITY_TEXT.RED }}>Gerbong {r.from}</span>
            <ArrowRight size={15} className="text-accent-ink" />
            <span style={{ color: DENSITY_TEXT.GREEN }}>Gerbong {r.to}</span>
          </div>
          <div className="mt-0.5 text-[13px] text-muted">
            ±{passengersToMove(occ(r.from), occ(r.to))} penumpang · skor <span className="tnum font-mono">{dec(r.score)}</span> ·
            keyakinan kamera <span className="tnum font-mono">{dec(Math.min(camConf(r.from), camConf(r.to)))}</span>
          </div>
        </button>
      ))}
      <p className="px-1 text-[12px] text-faint">
        Skor = masih nyaman (&lt;70%) + ruang kosong − jarak gerbong. Data simulasi.
      </p>

      <AnnouncePanel />

      {announcement && (
        <div className="rounded-xl bg-canvas px-3.5 py-3">
          <div className="text-[13px] font-bold text-primary">Naskah di dalam kereta</div>
          <p className="mt-1 text-[13px] text-ink">{announcement.textId ?? announcement.text}</p>
          <p className="mt-1 text-[12.5px] text-faint">{announcement.textEn}</p>
        </div>
      )}
    </div>
  );
}
