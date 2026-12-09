import { ArrowRight, Megaphone, UserRound } from "lucide-react";
import { useThemisStore } from "@/store/useThemisStore";
import { DENSITY_TEXT, passengersToMove, percent } from "@/lib/format";
import { cn } from "@/lib/cn";
import { WOMEN_CARS } from "@/lib/constants";

/** Daftar saran perpindahan + pengumuman yang akan disiarkan. */
export function RecommendationPanel() {
  const recommendation = useThemisStore((s) => s.recommendation);
  const announcement = useThemisStore((s) => s.announcement);
  const cars = useThemisStore((s) => s.cars);
  const redistribution = useThemisStore((s) => s.redistribution);
  const focusCamera = useThemisStore((s) => s.focusCamera);

  // Pilihan terbaik = pasangan yang sama dengan InsightBar, busur 3D, pintu
  // dan pengumuman (engine redistribusi). Engine rekomendasi melengkapi
  // dengan alternatif — tanpa duplikat — agar semua bagian UI konsisten.
  const items = [
    ...(redistribution
      ? [{ from: redistribution.fromCarId, to: redistribution.toCarId, confidence: redistribution.confidence, women: WOMEN_CARS.has(redistribution.toCarId) }]
      : []),
    ...(recommendation?.recommendations ?? []).map((r) => ({
      from: r.fromCarId,
      to: r.toCarId,
      confidence: r.confidence,
      women: r.isWomenPriority,
    })),
  ]
    .filter((it, i, arr) => arr.findIndex((o) => o.from === it.from && o.to === it.to) === i)
    .slice(0, 3);

  if (items.length === 0) {
    return (
      <div className="rounded-xl bg-canvas px-4 py-4 text-body text-muted">
        Distribusi penumpang sudah seimbang. Tidak ada saran perpindahan saat ini — coba pilih kondisi
        <b className="text-ink"> Jam Sibuk</b> atau <b className="text-ink">Tidak Merata</b> di atas.
      </div>
    );
  }

  const occ = (id: number) => cars.find((c) => c.carId === id)?.occupancyRatio ?? 0;

  return (
    <div className="space-y-2">
      {items.map((r, i) => (
        <button
          key={`${r.from}-${r.to}`}
          onClick={() => focusCamera({ kind: "pair", from: r.from, to: r.to })}
          className={cn(
            "block w-full rounded-xl border px-3.5 py-3 text-left transition hover:shadow-card",
            i === 0 ? "border-accent/50 bg-white" : "border-line bg-white",
          )}
        >
          <div className="flex items-center justify-between">
            <span className={cn("text-label font-semibold", i === 0 ? "text-accent-ink" : "text-muted")}>
              {i === 0 ? "Pilihan terbaik" : `Alternatif ${i}`}
            </span>
            {r.women && (
              <span className="flex items-center gap-1 rounded-full bg-tint px-2 py-0.5 text-label font-semibold text-primary">
                <UserRound size={11} /> Gerbong wanita
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2 font-display text-body font-bold text-ink">
            <span style={{ color: DENSITY_TEXT.RED }}>Gerbong {r.from}</span>
            <ArrowRight size={15} className="text-accent-ink" />
            <span style={{ color: DENSITY_TEXT.GREEN }}>Gerbong {r.to}</span>
          </div>
          <div className="mt-0.5 text-label text-muted">
            ±{passengersToMove(occ(r.from), occ(r.to))} penumpang · keyakinan {percent(r.confidence)}
          </div>
        </button>
      ))}

      {announcement && (
        <div className="rounded-xl bg-canvas px-3.5 py-3">
          <div className="flex items-center gap-1.5 text-label font-semibold text-primary">
            <Megaphone size={13} /> Pengumuman yang disiarkan
          </div>
          <p className="mt-1 text-label text-ink">{announcement.textId ?? announcement.text}</p>
          <p className="mt-1 text-label text-faint">{announcement.textEn}</p>
        </div>
      )}
    </div>
  );
}
