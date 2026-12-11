import { memo } from "react";
import { CUE } from "@/lib/theme";
import { DENSITY_COLOR, DENSITY_TEXT, UNSURE_COLOR } from "@/lib/format";
import { CUE_LABEL, CUE_TEXT, LOCKED_NOTE, LOCKED_TEXT, type CueLevel } from "@/engine/platformCue";
import { cn } from "@/lib/cn";

type Palette = "status" | "cue";
type Tone = "dark" | "light";

const STATUS_BY_LEVEL = { 1: "GREEN", 2: "YELLOW", 3: "RED" } as const;

/** Warna isi untuk satu level (null = tidak pasti). */
export function levelColor(level: CueLevel | null, palette: Palette = "status"): string {
  if (level == null) return palette === "cue" ? CUE.uncertain : UNSURE_COLOR;
  if (palette === "cue") return level === 1 ? CUE.lega : level === 2 ? CUE.sedang : CUE.padat;
  return DENSITY_COLOR[STATUS_BY_LEVEL[level]];
}

/** Warna teks status yang kontras untuk latar terang/gelap. */
export function levelTextColor(level: CueLevel | null, tone: Tone, palette: Palette = "status"): string {
  // Teks "PADAT" di latar PID memakai merah sedikit lebih terang agar kontras ≥ 4,5:1.
  if (tone === "dark") return palette === "cue" && level === 3 ? "#F06367" : levelColor(level, palette);
  if (level == null) return "#5B6478";
  return DENSITY_TEXT[STATUS_BY_LEVEL[level]];
}

/** Ikon orang kecil (SVG, tanpa dependensi). */
export function PersonIcon({ size = 10, color }: { size?: number; color: string }) {
  return (
    <svg width={size * 0.8} height={size} viewBox="0 0 8 10" aria-hidden>
      <circle cx="4" cy="2" r="1.8" fill={color} />
      <path d="M0.6 10 V6.6 C0.6 5.2 1.8 4.4 4 4.4 C6.2 4.4 7.4 5.2 7.4 6.6 V10 Z" fill={color} />
    </svg>
  );
}

interface Props {
  level: CueLevel | null;
  /** sm = chip/legenda, md = deret gerbong, lg = papan peron. */
  size?: "xs" | "sm" | "md" | "lg";
  tone?: Tone;
  palette?: Palette;
  /** Tampilkan tulisan status (bawaan: ya). */
  text?: boolean;
  /** Tampilkan ikon orang (bawaan: ya). */
  icons?: boolean;
  /** Tata letak: kolom (papan) atau baris (chip). */
  layout?: "row" | "col";
  upper?: boolean;
  /** Dikunci pengaman saturasi: "Tidak pasti · tidak disarankan" (level harus null). */
  locked?: boolean;
  /** Untuk gerbong terkunci: tampilkan teks kecil "lantai tertutup, kamera tidak bisa memastikan". */
  note?: boolean;
  className?: string;
}

const DIM = {
  xs: { segW: 10, segH: 2.5, gap: 1.5, icon: 8, text: "text-[10px]" },
  sm: { segW: 14, segH: 3, gap: 2, icon: 10, text: "text-[12px]" },
  md: { segW: 22, segH: 5, gap: 2.5, icon: 13, text: "text-[13px]" },
  lg: { segW: 34, segH: 7, gap: 4, icon: 18, text: "text-[15px]" },
} as const;

/**
 * Penanda status ganda: segmen (1/2/3) + ikon orang (1/2/3) + tulisan + warna.
 * Tidak ada informasi yang hanya lewat warna.
 */
export const StatusGlyph = memo(function StatusGlyph({
  level,
  size = "sm",
  tone = "light",
  palette = "status",
  text = true,
  icons = true,
  layout = "row",
  upper = false,
  locked = false,
  note = false,
  className,
}: Props) {
  const d = DIM[size];
  const col = levelColor(level, palette);
  const off = tone === "dark" ? (palette === "cue" ? CUE.off : "rgba(255,255,255,0.14)") : "rgba(18,24,51,0.12)";
  const lit = level ?? 0;
  const label = level == null ? "TIDAK PASTI" : CUE_LABEL[level];
  const isLocked = level == null && locked;
  const shown = isLocked ? (upper ? LOCKED_TEXT.toUpperCase() : LOCKED_TEXT) : upper ? label : CUE_TEXT[label];
  const segs = (
    <span
      className="inline-flex shrink-0 flex-col"
      style={{ gap: d.gap }}
      aria-hidden
    >
      {[3, 2, 1].map((i) => (
        <span
          key={i}
          className="block rounded-[1.5px]"
          style={{
            width: d.segW,
            height: d.segH,
            background: i <= lit ? col : off,
            outline: level == null ? `1px dashed ${col}` : undefined,
            outlineOffset: -1,
            opacity: level == null ? 0.7 : 1,
          }}
        />
      ))}
    </span>
  );
  const people = icons && (
    <span className="inline-flex shrink-0 items-end gap-[1px]" aria-hidden>
      {level == null ? (
        <span className="font-bold leading-none" style={{ color: col, fontSize: d.icon }}>
          ?
        </span>
      ) : (
        Array.from({ length: level }, (_, i) => <PersonIcon key={i} size={d.icon} color={col} />)
      )}
    </span>
  );
  return (
    <span
      role="img"
      aria-label={isLocked ? `Status ${LOCKED_TEXT}: ${LOCKED_NOTE}` : `Status ${CUE_TEXT[label]}`}
      className={cn(
        "inline-flex items-center",
        layout === "col" ? "flex-col gap-1.5" : "gap-1.5",
        className,
      )}
    >
      {segs}
      {people}
      {text && (
        <span className="inline-flex flex-col gap-0.5">
          <span
            className={cn(d.text, "font-bold leading-none", upper && "tracking-wide")}
            style={{ color: levelTextColor(level, tone, palette) }}
          >
            {shown}
          </span>
          {isLocked && note && (
            <span className="text-[11px] font-medium leading-tight" style={{ color: levelTextColor(null, tone, palette) }}>
              {LOCKED_NOTE}
            </span>
          )}
        </span>
      )}
    </span>
  );
});
