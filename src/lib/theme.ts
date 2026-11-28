/**
 * Nilai warna untuk konteks yang tidak bisa memakai class Tailwind
 * (three.js, recharts, inline SVG). Satu-satunya sumber hex di TS selain
 * `format.ts` (warna status). Semua tint diturunkan dari 3 warna brand.
 */
export const BRAND = {
  primary: "#2D2A70",
  accent: "#EC6C25",
  ink: "#1F2937",
  white: "#FFFFFF",
} as const;

/** Campur dua warna hex (t = 0 → a, t = 1 → b). */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => {
    const ca = (pa >> shift) & 255;
    const cb = (pb >> shift) & 255;
    return Math.round(ca + (cb - ca) * t);
  };
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

/** Tint brand: campuran warna dengan putih. amount = kadar warna (0..1). */
export const tint = (hex: string, amount: number) => mix(BRAND.white, hex, amount);

/** Warna lingkungan scene 3D — semua tint primary/ink. */
export const SCENE = {
  sky: tint(BRAND.primary, 0.08),
  ground: tint(BRAND.primary, 0.11),
  trackBed: tint(BRAND.primary, 0.2),
  rail: tint(BRAND.ink, 0.5),
  sleeper: tint(BRAND.primary, 0.28),
  platform: tint(BRAND.primary, 0.04),
  platformEdge: tint(BRAND.ink, 0.42),
  pillar: tint(BRAND.primary, 0.22),
  roof: tint(BRAND.primary, 0.14),
  city: tint(BRAND.primary, 0.16),
  hemiGround: tint(BRAND.primary, 0.22),
  fill: tint(BRAND.primary, 0.25),
} as const;
