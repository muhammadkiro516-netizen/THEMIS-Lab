import { memo } from "react";
import { CUE } from "@/lib/theme";
import { WOMEN_CARS } from "@/lib/constants";
import { StatusGlyph, levelColor } from "@/components/ui/StatusGlyph";
import { LOCKED_NOTE, LOCKED_TEXT, type CarCue } from "@/engine/platformCue";
import { OCCUPANCY_GREEN_MAX, OCCUPANCY_YELLOW_MAX } from "@/lib/constants";
import { cn } from "@/lib/cn";

/** Satu kotak gerbong di layar peron: nomor, WANITA, 3 segmen, ikon orang, status, persen. */
export const PidTile = memo(function PidTile({
  cue,
  best,
  compact = false,
  selected = false,
  onClick,
}: {
  cue: CarCue;
  best: boolean;
  compact?: boolean;
  selected?: boolean;
  onClick?: () => void;
}) {
  const women = WOMEN_CARS.has(cue.carId);
  const unsure = cue.level == null;
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      aria-label={`Gerbong ${cue.carId}${women ? ", khusus wanita" : ""}: ${cue.locked ? `${LOCKED_TEXT}, ${LOCKED_NOTE}` : cue.label}${cue.percent != null ? `, ${cue.percent} persen` : ""}${best ? ", paling lega" : ""}`}
      className={cn(
        "relative flex min-w-0 flex-col items-center rounded-[10px] text-center",
        compact ? "px-1 pb-1.5 pt-2" : "px-1.5 pb-3 pt-3.5",
        best && "ring-[3px] ring-white",
        selected && !best && "ring-2 ring-white/50",
        unsure && !cue.locked && "outline-dashed outline-2 -outline-offset-4 outline-[#8A93A8]/70",
        cue.locked && "outline outline-2 -outline-offset-4 outline-[#8A93A8]/80",
      )}
      style={{ background: CUE.pidTile }}
    >
      {best && (
        <span
          className={cn(
            "absolute -top-2.5 rounded-[4px] bg-white px-1.5 font-mono font-semibold leading-snug tracking-wide",
            compact ? "text-[9.5px]" : "text-[11px]",
          )}
          style={{ color: CUE.pidBg }}
        >
          PALING LEGA
        </span>
      )}
      <span className={cn("num leading-none text-white", compact ? "text-[22px]" : "text-[clamp(26px,3vw,40px)]")}>{cue.carId}</span>
      <span
        className={cn("mt-0.5 font-mono font-semibold tracking-wider", compact ? "text-[9.5px]" : "text-[11.5px]")}
        style={{ color: women ? "#C9B8FF" : "transparent" }}
        aria-hidden={!women}
      >
        WANITA
      </span>
      {cue.locked ? (
        <>
          <StatusGlyph level={null} palette="cue" tone="dark" size={compact ? "sm" : "md"} layout="col" upper text={false} className="mt-1.5" />
          <span className={cn("mt-1 font-bold uppercase leading-tight tracking-wide", compact ? "text-[9.5px]" : "text-[12px]")} style={{ color: CUE.uncertain }}>
            Tidak pasti
            <br />
            tidak disarankan
          </span>
          {!compact && <span className="mt-1 text-[10.5px] leading-tight text-white/65">{LOCKED_NOTE}</span>}
        </>
      ) : (
        <>
          <StatusGlyph
            level={cue.level}
            palette="cue"
            tone="dark"
            size={compact ? "sm" : "md"}
            layout="col"
            upper
            className="mt-1.5"
          />
          <span className={cn("tnum mt-1 font-mono text-white/80", compact ? "text-[11px]" : "text-[14px]")}>
            {cue.percent == null ? "—" : `${cue.percent}%`}
          </span>
        </>
      )}
      {cue.stale && <span className={cn("text-white/60", compact ? "text-[10px]" : "text-[12px]")}>perkiraan</span>}
    </Tag>
  );
});

export function PidRow({
  cues,
  best,
  compact = false,
  selected,
  onSelect,
  className,
}: {
  cues: CarCue[];
  best: number | null;
  compact?: boolean;
  selected?: number;
  onSelect?: (carId: number) => void;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-10", compact ? "gap-1" : "gap-1.5 lg:gap-2", className)}>
      {cues.map((c) => (
        <PidTile
          key={c.carId}
          cue={c}
          best={best === c.carId}
          compact={compact}
          selected={selected === c.carId}
          onClick={onSelect ? () => onSelect(c.carId) : undefined}
        />
      ))}
    </div>
  );
}

/** Legenda segmen (empat penanda). */
export function PidLegend({ compact = false }: { compact?: boolean }) {
  const pc = (v: number) => `${Math.round(v * 100)}%`;
  const items = [
    { level: 1 as const, name: "Lega", range: `<${pc(OCCUPANCY_GREEN_MAX)}` },
    { level: 2 as const, name: "Sedang", range: `${pc(OCCUPANCY_GREEN_MAX)}–${pc(OCCUPANCY_YELLOW_MAX)}` },
    { level: 3 as const, name: "Padat", range: `>${pc(OCCUPANCY_YELLOW_MAX)}` },
    { level: null, name: "Tidak pasti", range: "tidak disarankan" },
  ];
  return (
    <div className={cn("flex flex-wrap items-center gap-x-5 gap-y-1 text-white", compact ? "text-[12px]" : "text-[14px]")}>
      {items.map((it) => (
        <span key={it.name} className="inline-flex items-center gap-2">
          <StatusGlyph level={it.level} palette="cue" tone="dark" size="xs" text={false} icons={false} />
          <b className="font-semibold">{it.name}</b>
          <span className="text-white/70">{it.range}</span>
        </span>
      ))}
    </div>
  );
}

/** Ilustrasi bar LED di atas pintu (4 gerbong di sekitar gerbong terpilih). */
export function LedStrip({ cues, around, frozen, pulse = true }: { cues: CarCue[]; around: number; frozen: boolean; pulse?: boolean }) {
  const start = Math.max(1, Math.min(cues.length - 3, around - 1));
  const ids = [start, start + 1, start + 2, start + 3].filter((n) => n <= cues.length);
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {ids.map((id) => {
        const cue = cues[id - 1];
        const col = levelColor(cue.level, "cue");
        return (
          <div key={id} className="relative h-[120px] overflow-hidden rounded-[8px] bg-[#DDE1EA]">
            <span className="absolute right-2 top-1.5 font-mono text-[13px] font-semibold text-[#121833]">{id}</span>
            {[0.26, 0.74].map((fx) => (
              <div key={fx} className="absolute top-3 -translate-x-1/2" style={{ left: `${fx * 100}%` }}>
                <div className="flex gap-[3px] rounded-[4px] bg-[#121833] p-[4px]" aria-hidden>
                  {[0, 1, 2].map((k) => (
                    <span
                      key={k}
                      className={cn(
                        "block h-[7px] w-[16px] rounded-[1.5px]",
                        cue.level == null && !cue.locked && !frozen && pulse && "animate-led-pulse",
                      )}
                      style={{
                        // Terkunci: tiga segmen abu-abu diam. Tidak pasti (kamera): abu terang berdenyut.
                        background: cue.locked ? CUE.uncertain : cue.level == null ? "#d9dde8" : k < cue.level ? col : CUE.off,
                        opacity: cue.level == null && !cue.locked ? 0.5 : 1,
                      }}
                    />
                  ))}
                </div>
                <div className="mx-auto mt-1 h-[80px] w-[36px] border-x-2 border-[#9AA1B2] bg-[#B9C0CC]" />
              </div>
            ))}
            <div className="absolute inset-x-0 top-[62px] h-[6px] bg-[#D8343D]" />
            <span className="sr-only">
              Gerbong {id}: {cue.locked ? LOCKED_TEXT : cue.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
