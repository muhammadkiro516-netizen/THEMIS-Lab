import { ArrowRight, UserRound, Megaphone } from "lucide-react";
import { useThemisStore } from "@/store/useThemisStore";
import { useAdviceGate } from "@/store/useJourney";
import { usePeron } from "@/three/peron/usePeron";
import { DENSITY_TEXT, passengersToMove, percent } from "@/lib/format";
import { afterMove } from "@/engine/safeMove";
import { plan } from "@/engine/merata";
import { tt, useLang } from "@/lib/lang";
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
  useLang();
  const recommendation = useThemisStore((s) => s.recommendation);
  const announcement = useThemisStore((s) => s.announcement);
  const cars = useThemisStore((s) => s.cars);
  const sat = useThemisStore((s) => s.saturated);
  const redistribution = useThemisStore((s) => s.redistribution);
  const peron = usePeron((s) => s.on);
  const full = cars.some((c) => c.occupancyRatio > 0.7);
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
      <p className="text-[13px] font-bold text-primary" data-no-i18n>{tt("Yang akan naik di stasiun berikutnya", "People boarding at the next station")}</p>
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
            <span style={isLocked(sat[r.from]) ? { color: "#5B6478" } : { color: DENSITY_TEXT.RED }}>Gerbong {r.from}</span>
            <ArrowRight size={15} className="text-accent-ink" />
            <span style={{ color: DENSITY_TEXT.GREEN }}>Gerbong {r.to}</span>
          </div>
          <div className="mt-0.5 text-label text-muted" data-no-i18n>
            {tt(`±${passengersToMove(occ(r.from), occ(r.to))} orang · Gerbong ${r.to} jadi ${percent(afterMove(occ(r.from), occ(r.to)).to)}`, `±${passengersToMove(occ(r.from), occ(r.to))} people · car ${r.to} becomes ${percent(afterMove(occ(r.from), occ(r.to)).to)}`)}
          </div>
        </button>
      ))}
      <InTrain loads={cars.map((c) => c.occupancyRatio * 100)} />

      <AnnouncePanel />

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

/** Yang sudah di dalam kereta: hanya ke gerbong tepat di sebelah (aturan yang sama dengan bab "Meratakan isi kereta"). */
function InTrain({ loads }: { loads: number[] }) {
  const p = plan(loads);
  if (!p.moves.length) return null;
  return (
    <div className="rounded-[12px] bg-tint px-3.5 py-3" data-no-i18n>
      <p className="text-[13px] font-bold text-primary">{tt("Yang sudah di dalam kereta", "People already on board")}</p>
      <ul className="mt-1 grid gap-1">
        {p.moves.slice(0, 3).map((m) => (
          <li key={m.from} className="flex items-center gap-2 text-body font-bold">
            {tt("Gerbong", "Car")} {m.from + 1} <ArrowRight size={15} className="text-accent-ink" aria-hidden /> {m.to + 1}
            <span className="ml-auto text-label font-semibold text-muted">{tt(`sekitar ${m.n} orang`, `about ${m.n} people`)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-label text-muted">{tt("Hanya ke gerbong sebelah, kalau aman.", "Only to the next car, if it is safe.")}</p>
    </div>
  );
}
