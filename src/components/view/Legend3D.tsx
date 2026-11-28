import { RotateCcw } from "lucide-react";
import { useThemisStore } from "@/store/useThemisStore";
import { DENSITY_COLOR, DENSITY_LABEL, DENSITY_ORDER, DENSITY_RANGE } from "@/lib/format";

/** Legenda yang selalu terlihat di viewport + tombol kembali ke tampilan penuh. */
export function Legend3D() {
  const focusCamera = useThemisStore((s) => s.focusCamera);

  return (
    <div className="pointer-events-auto absolute bottom-3 left-3 z-50 flex flex-col items-start gap-2">
      <div className="glass flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl px-3 py-2 shadow-card">
        {DENSITY_ORDER.map((d) => (
          <span key={d} className="flex items-center gap-1.5 text-label text-ink">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: DENSITY_COLOR[d] }} />
            <b className="font-semibold">{DENSITY_LABEL[d]}</b>
            <span className="hidden font-mono text-faint sm:inline">{DENSITY_RANGE[d]}</span>
          </span>
        ))}
        <span className="hidden items-center gap-1.5 text-label text-ink sm:flex">
          <span className="h-0.5 w-5 rounded-full border-t-2 border-dashed border-accent" />
          Saran pindah
        </span>
      </div>
      <button
        onClick={() => focusCamera({ kind: "default" })}
        className="glass inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-label font-semibold text-primary shadow-card transition hover:bg-white"
      >
        <RotateCcw size={13} /> Tampilan penuh
      </button>
    </div>
  );
}
