import { RotateCcw } from "lucide-react";
import { useThemisStore } from "@/store/useThemisStore";
import { StatusGlyph } from "@/components/ui/StatusGlyph";
import { LOCK_DENSITY, OCCUPANCY_GREEN_MAX } from "@/lib/constants";

const pc = (v: number) => `${Math.round(v * 100)}%`;
/** Rentang dari konstanta: Sedang tinggal 40% … < ambang kunci, di atasnya terkunci (pengaman saturasi). */
const ITEMS = [
  { level: 1 as const, range: `< ${pc(OCCUPANCY_GREEN_MAX)}` },
  { level: 2 as const, range: Math.round(LOCK_DENSITY * 100) - Math.round(OCCUPANCY_GREEN_MAX * 100) <= 1 ? pc(OCCUPANCY_GREEN_MAX) : `${pc(OCCUPANCY_GREEN_MAX)}–<${pc(LOCK_DENSITY)}` },
  { level: null, range: `≥ ${pc(LOCK_DENSITY)}` },
];

/** Legenda yang selalu terlihat di viewport + tombol kembali ke tampilan penuh. */
export function Legend3D() {
  const focusCamera = useThemisStore((s) => s.focusCamera);

  return (
    <div className="pointer-events-auto absolute bottom-3 left-3 z-50 flex flex-col items-start gap-2">
      <div className="flex flex-wrap bg-white/95 items-center gap-x-3 gap-y-1 rounded-xl px-3 py-2 shadow-card">
        {ITEMS.map((it) => (
          <span key={String(it.level)} className="flex items-center gap-1.5 text-label text-ink">
            <StatusGlyph level={it.level} locked={it.level == null} size="xs" />
            <span className="hidden font-mono text-faint sm:inline">{it.range}</span>
          </span>
        ))}
        <span className="hidden items-center gap-1.5 text-label text-ink sm:flex">
          <span className="h-0.5 w-5 rounded-full bg-accent" />
          Saran pindah
        </span>
      </div>
      <button
        onClick={() => focusCamera({ kind: "default" })}
        className="inline-flex bg-white/95 items-center gap-1.5 rounded-full px-3 py-1.5 text-label font-semibold text-primary shadow-card transition hover:bg-white"
      >
        <RotateCcw size={13} /> Tampilan penuh
      </button>
    </div>
  );
}
