import { Box, Info, Layers, PersonStanding, Signpost } from "lucide-react";
import { useThemisStore } from "@/store/useThemisStore";
import { useViewPrefs } from "@/store/useViewPrefs";
import { cn } from "@/lib/cn";

/** Sakelar 2D Petugas / 3D Twin + alat 3D (Isyarat peron, preset kamera Peron). */
export function ViewToggle() {
  const viewMode = useThemisStore((s) => s.viewMode);
  const setViewMode = useThemisStore((s) => s.setViewMode);
  const focusCamera = useThemisStore((s) => s.focusCamera);
  const cues = useViewPrefs((s) => s.cues);
  const toggleCues = useViewPrefs((s) => s.toggleCues);

  return (
    <div className="pointer-events-auto absolute left-3 top-3 z-50 flex flex-wrap items-center gap-1.5" data-tour="viewtoggle">
      <div className="flex items-center gap-0.5 rounded-[12px] bg-white p-1 shadow-card">
        {(
          [
            { id: "2d", label: "2D Petugas", icon: Layers },
            { id: "3d", label: "3D Twin", icon: Box },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = viewMode === id;
          return (
            <button
              key={id}
              onClick={() => setViewMode(id)}
              className={cn(
                "flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-[13px] font-bold transition-colors duration-150",
                active ? "bg-primary text-white shadow-sm" : "text-muted hover:bg-tint hover:text-ink",
              )}
              aria-pressed={active}
            >
              <Icon size={13} />
              {label}
            </button>
          );
        })}
        <span
          tabIndex={0}
          className="tip mx-1 inline-grid h-5 w-5 cursor-help place-items-center rounded-full text-faint hover:text-ink"
          aria-label="Petugas memakai 2D karena paling cepat dibaca. 3D dipakai tim untuk membuat data latih sintetis, menguji letak kamera, dan menguji kondisi sulit."
        >
          <Info size={14} />
          <span className="tip-bubble left-0 right-auto rounded-[8px] bg-ink px-2.5 py-2 text-left text-[12.5px] font-medium leading-snug text-white shadow-xl">
            Petugas memakai 2D karena paling cepat dibaca. 3D dipakai tim untuk membuat data latih sintetis, menguji
            letak kamera, dan menguji kondisi sulit.
          </span>
        </span>
      </div>
      {viewMode === "3d" && (
        <div className="flex items-center gap-0.5 rounded-[12px] bg-white p-1 shadow-card" data-tour="peron-preset">
          <button
            onClick={toggleCues}
            aria-pressed={cues}
            className={cn(
              "flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[13px] font-semibold transition-colors duration-150",
              cues ? "bg-tint text-ink" : "text-muted hover:bg-tint",
            )}
            title="Tampilkan papan peron dan bar LED pintu"
          >
            <Signpost size={13} /> Isyarat peron: {cues ? "nyala" : "mati"}
          </button>
          <button
            onClick={() => focusCamera({ kind: "peron" })}
            className="flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[13px] font-semibold text-primary transition-colors duration-150 hover:bg-tint"
            title="Sudut pandang setinggi mata orang di peron"
          >
            <PersonStanding size={14} /> Peron
          </button>
        </div>
      )}
    </div>
  );
}
