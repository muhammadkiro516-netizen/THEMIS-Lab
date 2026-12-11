import { RotateCcw } from "lucide-react";
import { useThemisStore } from "@/store/useThemisStore";
import { DENSITY_ORDER, DENSITY_RANGE } from "@/lib/format";
import { StatusGlyph } from "@/components/ui/StatusGlyph";

/** Legenda yang selalu terlihat di viewport + tombol kembali ke tampilan penuh. */
export function Legend3D() {
  const focusCamera = useThemisStore((s) => s.focusCamera);

  return (
    <div className="pointer-events-auto absolute bottom-3 left-3 z-50 flex flex-col items-start gap-2">
      <div className="flex flex-wrap bg-white/95 items-center gap-x-3 gap-y-1 rounded-xl px-3 py-2 shadow-card">
        {DENSITY_ORDER.map((d, i) => (
          <span key={d} className="flex items-center gap-1.5 text-label text-ink">
            <StatusGlyph level={(i + 1) as 1 | 2 | 3} size="xs" />
            <span className="hidden font-mono text-faint sm:inline">{DENSITY_RANGE[d]}</span>
          </span>
        ))}
        <span className="flex items-center gap-1.5 text-label text-ink">
          <StatusGlyph level={null} size="xs" />
        </span>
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
