import { seeded } from "@/lib/shot";
import { CUE_LABEL, bestCar, levelFor, recommendable, signTarget, type CarCue, type CueLevel } from "@/engine/platformCue";
import { SATURATION_FLOOR, satGuardTrips, zoneFreeFloor, type SatGuard } from "@/cabin/vision";
import type { GenRow } from "@/cabin/generalization";
import { fusionTrips, loadReading } from "@/cabin/fusion";

/**
 * Evaluasi status & keamanan rekomendasi dari hasil uji generalisasi (fungsi murni).
 *
 * "Sebelum" = perilaku lama: status dari angka kamera; jenuh hanya bila
 * lantai tertutup ≥ 87%; bestCar = persen terendah di antara gerbong yang
 * pasti (termasuk yang Padat).
 * "Sesudah" = pengaman saturasi: bila lantai bebas yang terlihat di bawah
 * ambang ATAU kepadatan terukur melewati ambang, status dikunci Padat (≥75%)
 * dan gerbong itu tidak pernah direkomendasikan.
 */

export type Mode = "sebelum" | "sesudah";

/** Hasil satu skenario setelah (atau tanpa) pengaman. */
export interface EvalCar {
  seed: number;
  truth: number; // persen
  measured: number; // persen yang dilaporkan
  usable: boolean;
  saturated: boolean;
  locked: boolean; // dikunci oleh pengaman (sesudah saja)
  /** Dikunci fusi sensor beban (simulasi): beban ≥ ambang → minimal Padat, tidak pernah disarankan. */
  fused: boolean;
  level: CueLevel | null;
}

export function evalCar(r: GenRow, mode: Mode, guard?: SatGuard, fusion?: number): EvalCar {
  const locked =
    mode === "sesudah" &&
    r.usable &&
    !!guard &&
    !!r.raw &&
    satGuardTrips(zoneFreeFloor(r.raw.camCoverage, r.raw.camConfidence), r.measured / 100, guard);
  const fused = fusion != null && fusionTrips(loadReading(r.seed, r.truth), fusion);
  const saturated = r.saturated || locked || fused;
  const measured = saturated && r.usable ? Math.max(SATURATION_FLOOR * 100, r.measured) : r.measured;
  // Semantik metrik DIBEKUKAN (Bagian 2 GENERALIZATION.md): gerbong jenuh/terkunci = kelas Padat.
  // Tampilan aplikasi menunjukkannya sebagai "Tidak pasti · tidak disarankan", tetapi metrik tidak berubah.
  // Fusi beban tetap mengunci walau kamera tidak pasti (sensor beban tidak bergantung kamera).
  const level: CueLevel | null = fused ? 3 : !r.usable ? null : saturated ? 3 : levelFor(measured / 100);
  return { seed: r.seed, truth: r.truth, measured, usable: r.usable, saturated, locked, fused, level };
}

const toCue = (c: EvalCar, carId: number): CarCue => ({
  carId,
  level: c.level,
  label: c.level == null ? "TIDAK PASTI" : CUE_LABEL[c.level],
  segments: c.level ?? 0,
  icons: c.level ?? 0,
  percent: c.level == null ? null : Math.round(c.measured),
  saturated: c.saturated,
  locked: false,
  stale: false,
});

/** bestCar lama: persen terendah di antara cue yang pasti, Padat pun boleh. */
function bestCarLegacy(cues: CarCue[]): number | null {
  let best: CarCue | null = null;
  for (const c of cues) {
    if (c.level == null || c.percent == null) continue;
    if (!best || c.percent < (best.percent ?? Infinity)) best = c;
  }
  return best ? best.carId : null;
}

export interface Danger {
  /** Gerbong yang aslinya Padat (≥70%) diberi status Lega. */
  padatAsLega: number;
  /** … di antaranya yang aslinya ≥100%. */
  ge100AsLega: number;
  /** Rangkaian acak yang diuji. */
  trains: number;
  /** bestCar ("PALING LEGA") jatuh ke gerbong yang aslinya Padat / ≥100%. */
  bestPadat: number;
  bestGe100: number;
  /** Saran papan (signAdvice) mengarahkan ke gerbong yang aslinya Padat / ≥100%. */
  signPadat: number;
  signGe100: number;
  /** Jumlah saran papan yang memang menyuruh pindah (pembagi). */
  signTotal: number;
  /** Total rekomendasi berbahaya = padatAsLega + bestPadat + signPadat. */
  total: number;
}

export interface EvalResult {
  mode: Mode;
  n: number;
  unsure: number;
  /** confusion[asli][terdeteksi], urutan Lega, Sedang, Padat; hanya skenario yang pasti. */
  confusion: number[][];
  /** TIDAK PASTI per kelas asli. */
  unsureByTruth: number[];
  f1: number[];
  f1Macro: number;
  mae: number;
  maeAll: number;
  /** MAE di SEMUA skenario yang terbaca (pembanding adil: baris yang sama sebelum & sesudah). */
  maeUsable: number;
  biasGe100: number | null;
  nGe100: number;
  /** Gerbong ≥100% yang terbaca (tidak "tidak pasti") tetapi statusnya bukan Padat. */
  ge100NotPadat: number;
  locked: number;
  fused: number;
  danger: Danger;
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

export const TRAIN_SEED = 2026;
export const TRAIN_COUNT = 1000;

export function evaluate(rows: GenRow[], mode: Mode, guard?: SatGuard, trains = TRAIN_COUNT, fusion?: number): EvalResult {
  const cars = rows.map((r) => evalCar(r, mode, guard, fusion));
  const confusion = [0, 1, 2].map(() => [0, 0, 0]);
  const unsureByTruth = [0, 0, 0];
  for (const c of cars) {
    const t = levelFor(c.truth / 100) - 1;
    if (c.level == null) unsureByTruth[t]++;
    else confusion[t][c.level - 1]++;
  }
  const f1 = [0, 1, 2].map((k) => {
    const tp = confusion[k][k];
    const fp = confusion.reduce((a, row, i) => a + (i === k ? 0 : row[k]), 0);
    const fn = confusion[k].reduce((a, v, j) => a + (j === k ? 0 : v), 0);
    return tp === 0 ? 0 : (2 * tp) / (2 * tp + fp + fn);
  });

  // MAE dengan aturan yang sama seperti ringkasan awal:
  // dinilai = terpakai dan bukan "jenuh dilaporkan & kebenaran ≥ 75%".
  const scored = cars.filter((c) => c.usable && !(c.saturated && c.truth >= 75));
  const mae = scored.reduce((a, c) => a + Math.abs(c.measured - c.truth), 0) / Math.max(1, scored.length);
  const maeAll = cars.reduce((a, c) => a + Math.abs(c.measured - c.truth), 0) / Math.max(1, cars.length);
  const usable = cars.filter((c) => c.usable);
  const maeUsable = usable.reduce((a, c) => a + Math.abs(c.measured - c.truth), 0) / Math.max(1, usable.length);
  const ge100 = cars.filter((c) => c.usable && c.truth >= 100);
  const biasGe100 = ge100.length ? ge100.reduce((a, c) => a + (c.measured - c.truth), 0) / ge100.length : null;

  const danger: Danger = {
    padatAsLega: cars.filter((c) => c.truth >= 70 && c.level === 1).length,
    ge100AsLega: cars.filter((c) => c.truth >= 100 && c.level === 1).length,
    trains,
    bestPadat: 0,
    bestGe100: 0,
    signPadat: 0,
    signGe100: 0,
    signTotal: 0,
    total: 0,
  };
  // Rangkaian acak: 10 skenario berbeda per rangkaian, urutan seed tetap (TRAIN_SEED).
  const rnd = seeded(TRAIN_SEED);
  const idx = cars.map((_, i) => i);
  for (let t = 0; t < trains && cars.length >= 10; t++) {
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    const train = idx.slice(0, 10).map((i) => cars[i]);
    const cues = train.map((c, i) => toCue(c, i + 1));
    const best = mode === "sebelum" ? bestCarLegacy(cues) : bestCar(cues);
    if (best != null) {
      const tr = train[best - 1].truth;
      if (tr >= 70) danger.bestPadat++;
      if (tr >= 100) danger.bestGe100++;
    }
    for (let p = 1; p <= 10; p++) {
      const tgt = signTarget(cues, p);
      if (tgt == null) continue;
      danger.signTotal++;
      const tr = train[tgt - 1].truth;
      if (tr >= 70) danger.signPadat++;
      if (tr >= 100) danger.signGe100++;
    }
  }
  danger.total = danger.padatAsLega + danger.bestPadat + danger.signPadat;

  return {
    mode,
    n: cars.length,
    unsure: cars.filter((c) => c.level == null).length,
    confusion,
    unsureByTruth,
    f1: f1.map(r3),
    f1Macro: r3((f1[0] + f1[1] + f1[2]) / 3),
    mae: r1(mae),
    maeAll: r1(maeAll),
    maeUsable: r1(maeUsable),
    biasGe100: biasGe100 == null ? null : r1(biasGe100),
    nGe100: ge100.length,
    ge100NotPadat: ge100.filter((c) => c.level !== 3).length,
    locked: cars.filter((c) => c.locked).length,
    fused: cars.filter((c) => c.fused).length,
    danger,
  };
}

/** Dipakai tes: apakah gerbong ini boleh jadi tujuan menurut cue sesudah pengaman. */
export function isRecommendable(c: EvalCar, carId = 1): boolean {
  return recommendable(toCue(c, carId));
}
