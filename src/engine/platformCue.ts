import { OCCUPANCY_GREEN_MAX, OCCUPANCY_YELLOW_MAX } from "@/lib/constants";
import { isAccessBlocked } from "@/engine/access";

/**
 * Isyarat Peron — model data murni.
 *
 * Setiap status gerbong memakai EMPAT penanda sekaligus: jumlah segmen,
 * jumlah ikon orang, tulisan, dan warna. Jadi tetap terbaca oleh penyandang
 * buta warna, di layar hitam-putih, atau dari jauh.
 */
export type CueLevel = 1 | 2 | 3; // 1 Lega, 2 Sedang, 3 Padat
export type CueLabel = "LEGA" | "SEDANG" | "PADAT" | "TIDAK PASTI";

export interface CarCue {
  carId: number;
  /** null = tidak pasti (keyakinan < 0,5 atau kamera padam). */
  level: CueLevel | null;
  label: CueLabel;
  segments: 0 | 1 | 2 | 3;
  icons: 0 | 1 | 2 | 3;
  /** Persen dibulatkan; null bila tidak pasti. */
  percent: number | null;
  /** Kamera jenuh / dikunci pengaman (sumber kunci dari Lab Kamera). */
  saturated: boolean;
  /**
   * Dikunci pengaman saturasi: ditampilkan "Tidak pasti · tidak disarankan"
   * (warna tidak pasti, tanpa angka) dan tidak pernah direkomendasikan.
   */
  locked: boolean;
  /** Data lebih tua dari satu antarstasiun → label "perkiraan". */
  stale: boolean;
}

export const CUE_LABEL: Record<CueLevel, CueLabel> = { 1: "LEGA", 2: "SEDANG", 3: "PADAT" };
/** Teks gerbong terkunci pengaman saturasi. */
export const LOCKED_TEXT = "Tidak pasti · tidak disarankan";
export const LOCKED_NOTE = "lantai tertutup, kamera tidak bisa memastikan";

/**
 * Terkunci = pipeline kamera menandai gerbong jenuh / kena pengaman saturasi.
 * Angka skenario (tanpa piksel) tidak pernah dikunci berdasarkan besarnya.
 */
export function isLocked(saturated: boolean | undefined): boolean {
  return !!saturated;
}
/** Label kalimat (dipakai di UI non-PID). */
export const CUE_TEXT: Record<CueLabel, string> = {
  LEGA: "Lega",
  SEDANG: "Sedang",
  PADAT: "Padat",
  "TIDAK PASTI": "Tidak pasti",
};

export function levelFor(ratio: number): CueLevel {
  if (ratio < OCCUPANCY_GREEN_MAX) return 1;
  if (ratio < OCCUPANCY_YELLOW_MAX) return 2;
  return 3;
}

export function cueFor(
  ratio: number,
  confidence: number,
  opts: { saturated?: boolean; stale?: boolean; carId: number } = { carId: 0 },
): CarCue {
  const stale = !!opts.stale;
  if (!(confidence >= 0.5) || !Number.isFinite(ratio)) {
    return {
      carId: opts.carId,
      level: null,
      label: "TIDAK PASTI",
      segments: 0,
      icons: 0,
      percent: null,
      saturated: false,
      locked: false,
      stale,
    };
  }
  const saturated = !!opts.saturated;
  if (isLocked(saturated)) {
    return {
      carId: opts.carId,
      level: null,
      label: "TIDAK PASTI",
      segments: 0,
      icons: 0,
      percent: null,
      saturated,
      locked: true,
      stale,
    };
  }
  const level: CueLevel = levelFor(ratio);
  return {
    carId: opts.carId,
    level,
    label: CUE_LABEL[level],
    segments: level,
    icons: level,
    percent: Math.round(Math.max(0, ratio) * 100),
    saturated,
    locked: false,
    stale,
  };
}

/**
 * Boleh dijadikan tujuan? Tidak untuk: posisi "akses penuh", tidak pasti, Padat, atau dikunci
 * pengaman saturasi (kamera jenuh). Gerbong seperti itu tidak pernah
 * direkomendasikan, berapa pun angka persennya.
 */
export function recommendable(c: CarCue): boolean {
  return c.level != null && c.level < 3 && !c.saturated && !c.locked && c.percent != null && !isAccessBlocked(c.carId);
}

/** Gerbong dengan keterisian terendah di antara cue yang boleh direkomendasikan; null bila tidak ada. */
export function bestCar(cues: CarCue[]): number | null {
  let best: CarCue | null = null;
  for (const c of cues) {
    if (!recommendable(c)) continue;
    if (!best || (c.percent ?? Infinity) < (best.percent ?? Infinity)) best = c;
  }
  return best ? best.carId : null;
}

/** Jarak maksimum yang boleh disarankan: lebih dari ini memicu orang berlari di peron. */
export const MAX_SHIFT = 2;

/**
 * Kalimat untuk papan di posisi gerbong `carId`.
 * Arah "depan" = menuju gerbong 1.
 */
/** Gerbong tujuan yang disarankan papan di posisi `carId` (null = tidak menyarankan pindah). */
export function signTarget(cues: CarCue[], carId: number): number | null {
  const here = cues.find((c) => c.carId === carId);
  // Gerbong terkunci tetap boleh menyarankan pindah ke gerbong Lega terdekat (tujuannya pasti Lega).
  if (!here || here.level === 1 || (here.level == null && !here.locked)) return null;
  let pick: CarCue | null = null;
  for (const c of cues) {
    if (c.level !== 1 || !recommendable(c)) continue;
    const d = Math.abs(c.carId - carId);
    if (d === 0 || d > MAX_SHIFT) continue;
    if (
      !pick ||
      d < Math.abs(pick.carId - carId) ||
      (d === Math.abs(pick.carId - carId) && (c.percent ?? Infinity) < (pick.percent ?? Infinity))
    ) {
      pick = c;
    }
  }
  return pick ? pick.carId : null;
}

export function signAdvice(cues: CarCue[], carId: number): string {
  const here = cues.find((c) => c.carId === carId);
  if (!here || (here.level == null && !here.locked)) {
    return "Info gerbong ini tidak pasti. Tanyakan petugas peron.";
  }
  if (here.level === 1) return "Tunggu di sini.";
  const target = signTarget(cues, carId);
  const pick = target == null ? null : cues.find((c) => c.carId === target);
  if (!pick) {
    return here.locked
      ? "Gerbong di sini tidak disarankan: lantai tertutup, kamera tidak bisa memastikan. Tunggu kereta berikutnya bila memungkinkan."
      : "Semua gerbong dekat sini padat. Tunggu kereta berikutnya bila memungkinkan.";
  }
  const n = Math.abs(pick.carId - carId);
  const arah = pick.carId < carId ? "depan" : "belakang";
  return `Gerbong ${pick.carId} lebih lega, geser ${n} gerbong ke arah ${arah}.`;
}
