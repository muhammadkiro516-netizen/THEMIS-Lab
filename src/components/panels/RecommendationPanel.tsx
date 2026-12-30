import { ArrowRight, Megaphone, UserRound } from "lucide-react";
import { useThemisStore } from "@/store/useThemisStore";
import { usePeron } from "@/three/peron/usePeron";
import { DENSITY_TEXT, passengersToMove, percent } from "@/lib/format";
import { afterMove } from "@/engine/safeMove";
import { tt, useLang } from "@/lib/lang";
import { cn } from "@/lib/cn";
import { WOMEN_CARS } from "@/lib/constants";

/** Daftar saran perpindahan + pengumuman yang akan disiarkan. */
export function RecommendationPanel() {
  useLang();
  const recommendation = useThemisStore((s) => s.recommendation);
  const announcement = useThemisStore((s) => s.announcement);
  const cars = useThemisStore((s) => s.cars);
  const redistribution = useThemisStore((s) => s.redistribution);
  const peron = usePeron((s) => s.on);
  const full = cars.some((c) => c.occupancyRatio > 0.7);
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
      <div className="rounded-xl bg-canvas px-4 py-4 text-body text-muted" data-no-i18n>
        {peron
          ? tt("Peron Hidup sedang diputar. Ikuti panel lantai di dalam gambar 3D.", "The live platform is playing. Follow the floor panels in the 3D view.")
          : full
            ? tt("Tidak ada tujuan yang aman. Semua gerbong akan melewati 70% bila ditambah. THEMIS memilih diam daripada memindahkan kepadatan.", "No safe target. Every car would pass 70% if people were added. THEMIS stays silent rather than move the crowd.")
            : tt("Penumpang sudah tersebar rata. Coba kondisi Jam Sibuk atau Tidak Merata di atas.", "Riders are already spread out. Try Rush hour or Uneven above.")}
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
          <div className="mt-0.5 text-label text-muted" data-no-i18n>
            {tt(`±${passengersToMove(occ(r.from), occ(r.to))} orang · Gerbong ${r.to} jadi ${percent(afterMove(occ(r.from), occ(r.to)).to)}`, `±${passengersToMove(occ(r.from), occ(r.to))} people · car ${r.to} becomes ${percent(afterMove(occ(r.from), occ(r.to)).to)}`)}
          </div>
        </button>
      ))}

      {announcement && (
        <div className="rounded-xl bg-canvas px-3.5 py-3">
          <div className="flex items-center gap-1.5 text-label font-semibold text-primary">
            <Megaphone size={13} /> Contoh pengumuman
          </div>
          <p className="mt-1 text-label text-ink" lang="id" data-no-i18n>{announcement.textId ?? announcement.text}</p>
          <p className="mt-1 text-label text-faint">{announcement.textEn}</p>
        </div>
      )}
    </div>
  );
}
