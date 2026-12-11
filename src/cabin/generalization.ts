import { seeded } from "@/lib/shot";
import { CABIN, CAPACITY, DOOR_X, SEATS, STANDING_SLOTS } from "@/cabin/layout";
import type { Agent } from "@/cabin/crowd";
import type { Lighting } from "@/cabin/useCabinLab";

/**
 * Uji generalisasi Lab Kamera (fungsi murni + bus kecil ke VisionDriver).
 *
 * Seed KALIBRASI (0–999) dan seed UJI (mulai 10000) dipisah. Hasil uji tidak
 * pernah dipakai untuk mengubah kalibrasi.
 *
 * Variasi tata letak dibuat parametris sederhana (tanpa model 3D baru):
 *   standar        kursi memanjang biasa
 *   lebih-berdiri  kursi lebih pendek → paling banyak separuh kursi terpakai,
 *                  sisanya berdiri
 *   kursi-roda     area kursi roda/bagasi dekat pintu 2: satu kursi roda
 *                  (dihitung 1 penumpang), area itu tidak dipakai berdiri
 */
export const TEST_SEED0 = 10000;

export type LayoutKind = "standar" | "lebih-berdiri" | "kursi-roda";
export type PaletteKind = "beragam" | "gelap" | "terang";
export type SpreadKind = "merata" | "dekat-pintu" | "satu-sisi";
export type GenLight = Extract<Lighting, "day" | "night" | "glare">;

export interface GenScenario {
  seed: number;
  layout: LayoutKind;
  camHeight: number; // m
  tilt: number; // derajat
  tiltDir: number; // rad, arah miring
  light: GenLight;
  palette: PaletteKind;
  luggage: number; // 0..0.4
  spread: SpreadKind;
  passengers: number; // 0..240 (diminta)
}

export const FACTOR_LABEL: Record<string, string> = {
  layout: "Tata letak",
  camHeight: "Tinggi kamera",
  tilt: "Kemiringan kamera",
  light: "Cahaya",
  palette: "Palet pakaian",
  luggage: "Barang bawaan",
  spread: "Sebaran",
  passengers: "Jumlah penumpang",
};
export const VALUE_LABEL: Record<string, string> = {
  standar: "standar",
  "lebih-berdiri": "lebih banyak berdiri",
  "kursi-roda": "area kursi roda/bagasi",
  day: "siang",
  night: "malam",
  glare: "silau",
  beragam: "beragam",
  gelap: "gelap semua",
  terang: "terang semua",
  merata: "merata",
  "dekat-pintu": "menumpuk dekat pintu",
  "satu-sisi": "menumpuk satu sisi",
};

const pick = <T,>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];

export function makeScenario(seed: number): GenScenario {
  const r = seeded(seed);
  return {
    seed,
    layout: pick(r, ["standar", "lebih-berdiri", "kursi-roda"] as const),
    camHeight: Math.round((2.1 + r() * 0.4) * 100) / 100,
    tilt: Math.round((r() * 10 - 5) * 10) / 10,
    tiltDir: r() * Math.PI * 2,
    light: pick(r, ["day", "night", "glare"] as const),
    palette: pick(r, ["beragam", "gelap", "terang"] as const),
    luggage: Math.round(r() * 0.4 * 100) / 100,
    spread: pick(r, ["merata", "dekat-pintu", "satu-sisi"] as const),
    passengers: Math.floor(r() * 241),
  };
}

/** Seed kalibrasi: 0–999. Hanya dipakai untuk menentukan ambang, tidak pernah untuk melaporkan akurasi. */
export const CALIB_SEED_MAX = 999;

export function makeScenarios(n: number, seed0 = TEST_SEED0): GenScenario[] {
  return Array.from({ length: n }, (_, i) => makeScenario(seed0 + i));
}

const SHIRT: Record<PaletteKind, number[]> = {
  beragam: [0x2d2a70, 0x1f2937, 0xf3f4f6, 0x3b5b92, 0x8a1c1c, 0x4b5563, 0x0f766e, 0xd1d5db, 0x6d28d9, 0x9a3412, 0xbe185d, 0xb45309],
  gelap: [0x111111, 0x161b26, 0x1f2937, 0x0f172a, 0x27272a, 0x1c1917],
  terang: [0xf5f5f4, 0xe5e7eb, 0xfafaf9, 0xf1f5f9, 0xe7e5e4, 0xdbeafe],
};
const PANTS: Record<PaletteKind, number[]> = {
  beragam: [0x111827, 0x1f2937, 0x1e3a5f, 0x3f3f46, 0x44403c],
  gelap: [0x0b0b0b, 0x111827, 0x18181b],
  terang: [0xd6d3d1, 0xe5e7eb, 0xcbd5e1],
};
const SKINS = [0xc69c7d, 0xb98a68, 0xa87856, 0xd3a988, 0x8d5f41, 0xe0b897];
const HAIRS = [0x111111, 0x1c1917, 0x292524, 0x3f2a1d];

/** Kotak kursi roda (dekat pintu 2) — area ini tidak dipakai berdiri. */
export const WHEELCHAIR = { x: DOOR_X[1] + 0.95, z: 0.55, w: 0.75, l: 1.1, h: 0.95 };
const inWheelchair = (x: number, z: number) =>
  Math.abs(x - WHEELCHAIR.x) < WHEELCHAIR.l / 2 + 0.25 && Math.abs(z - WHEELCHAIR.z) < WHEELCHAIR.w / 2 + 0.25;

export interface Suitcase {
  x: number;
  z: number;
  yaw: number;
}

export interface Placement {
  agents: Agent[];
  suitcases: Suitcase[];
  wheelchair: boolean;
  /** Jumlah penumpang yang benar-benar ditempatkan (termasuk kursi roda). */
  count: number;
}

/** Tempatkan penumpang langsung di posisi akhir sesuai faktor skenario. */
export function placeScenario(sc: GenScenario): Placement {
  const r = seeded(sc.seed * 7 + 3);
  const wheelchair = sc.layout === "kursi-roda" && sc.passengers > 0;
  let want = sc.passengers - (wheelchair ? 1 : 0);
  const seatCap = sc.layout === "lebih-berdiri" ? Math.floor(SEATS.length * 0.5) : SEATS.length;
  // kursi: acak
  const seatIdx = SEATS.map((_, i) => i).sort(() => r() - 0.5);
  const seatWeight = (i: number) => (sc.spread === "satu-sisi" ? (SEATS[i].x < 0 ? 1 : 0.25) : 1);
  const seats = seatIdx
    .map((i) => ({ i, k: Math.pow(r(), 1 / seatWeight(i)) }))
    .sort((a, b) => b.k - a.k)
    .slice(0, Math.min(want, seatCap))
    .map((s) => s.i);
  want -= seats.length;
  // berdiri: sampel berbobot tanpa pengembalian (Efraimidis–Spirakis)
  const w = (x: number) => {
    if (sc.spread === "merata") return 1;
    if (sc.spread === "dekat-pintu") return 0.06 + Math.exp(-Math.pow(Math.min(...DOOR_X.map((d) => Math.abs(x - d))), 2) / 1.2);
    return x < 0 ? 1 : 0.12;
  };
  const slots = STANDING_SLOTS.map((s, i) => ({ s, i }))
    .filter(({ s }) => !(wheelchair && inWheelchair(s.x, s.z)))
    .map(({ s, i }) => ({ s, i, k: Math.pow(r(), 1 / w(s.x)) }))
    .sort((a, b) => b.k - a.k)
    .slice(0, Math.max(0, want));

  const agents: Agent[] = [];
  const suitcases: Suitcase[] = [];
  let id = 1;
  const mk = (x: number, z: number, yaw: number, seat: number): Agent => {
    const female = r() < 0.5;
    const hijab = female && r() < 0.62;
    const pal = SHIRT[sc.palette];
    const luggage = r() < sc.luggage;
    const a: Agent = {
      id: id++,
      x,
      z,
      yaw,
      state: "idle",
      path: [],
      seat,
      slot: -1,
      height: (female ? 1.52 : 1.62) + r() * 0.16,
      shirt: pick(r, pal),
      pants: pick(r, PANTS[sc.palette]),
      skin: pick(r, SKINS),
      hair: hijab ? pick(r, pal) : pick(r, HAIRS),
      hijab,
      backpack: luggage,
      phase: r() * Math.PI * 2,
      speed: 1.2,
      walk: 0,
    };
    // separuh pembawa barang membawa koper di lantai (berdiri saja)
    if (luggage && seat < 0 && r() < 0.5) {
      const sx = x + (r() < 0.5 ? -0.32 : 0.32);
      if (Math.abs(sx) < CABIN.length / 2 - 0.3) suitcases.push({ x: sx, z: z * 0.92, yaw: r() * Math.PI });
    }
    return a;
  };
  for (const i of seats) agents.push(mk(SEATS[i].x, SEATS[i].z, SEATS[i].yaw, i));
  for (const { s } of slots) agents.push(mk(s.x + (r() - 0.5) * 0.08, s.z + (r() - 0.5) * 0.08, (r() - 0.5) * Math.PI * 2, -1));
  return { agents, suitcases, wheelchair, count: agents.length + (wheelchair ? 1 : 0) };
}

/* ───────────────────────── hasil & metrik ───────────────────────── */

export interface GenRow {
  seed: number;
  layout: LayoutKind;
  camHeight: number;
  tilt: number;
  light: GenLight;
  palette: PaletteKind;
  luggage: number;
  spread: SpreadKind;
  passengers: number;
  /** penumpang / 200 × 100 */
  truth: number;
  /** hasil kamera, persen */
  measured: number;
  err: number;
  abs: number;
  confidence: number;
  saturated: boolean;
  /** Keyakinan ≥ 0,5 → angka dipakai. Di bawahnya sistem melapor "TIDAK PASTI". */
  usable: boolean;
  /** Skenario jenuh yang ditangani benar (lapor jenuh & kebenaran ≥ 75%). */
  satOk: boolean;
  /** Data mentah fusi (untuk pengaman saturasi): lantai tertutup gabungan & per kamera. */
  raw?: GenRaw;
  thumb?: string;
}

export interface GenRaw {
  /** Lantai tertutup ÷ lantai terbaca, gabungan kamera yang yakin (0..1). */
  coverage: number;
  camCoverage: number[];
  camReadable: number[];
  camConfidence: number[];
}

export function makeRow(sc: GenScenario, count: number, measured: number, confidence: number, saturated: boolean): GenRow {
  const truth = Math.round((count / CAPACITY) * 1000) / 10;
  const m = Math.round(measured * 1000) / 10;
  const err = Math.round((m - truth) * 10) / 10;
  return {
    seed: sc.seed,
    layout: sc.layout,
    camHeight: sc.camHeight,
    tilt: sc.tilt,
    light: sc.light,
    palette: sc.palette,
    luggage: sc.luggage,
    spread: sc.spread,
    passengers: count,
    truth,
    measured: m,
    err,
    abs: Math.abs(err),
    confidence: Math.round(confidence * 100) / 100,
    saturated,
    usable: confidence >= 0.5,
    satOk: confidence >= 0.5 && saturated && truth >= 75,
  };
}

function quantile(xs: number[], q: number): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const i = Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1));
  return s[i];
}

function pearson(a: number[], b: number[]): number | null {
  const n = a.length;
  if (n < 3) return null;
  const ma = a.reduce((x, y) => x + y, 0) / n;
  const mb = b.reduce((x, y) => x + y, 0) / n;
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < n; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) ** 2;
    sbb += (b[i] - mb) ** 2;
  }
  if (saa === 0 || sbb === 0) return null;
  return sab / Math.sqrt(saa * sbb);
}

export interface GenSummary {
  n: number;
  /** Skenario yang dinilai dengan selisih (tidak termasuk jenuh yang ditangani benar). */
  scored: number;
  /** Dilaporkan "TIDAK PASTI" (keyakinan < 0,5) — tidak dipakai untuk saran. */
  unsure: number;
  /** MAE semua skenario apa adanya (termasuk yang tidak pasti). */
  maeAll: number;
  mae: number;
  p90: number;
  max: number;
  within10: number | null; // 0..1, hanya kebenaran ≤ 80%
  satAcc: number | null; // 0..1
  satN: number;
  meanConf: number;
  corrConfErr: number | null;
}

/** Dinilai dengan selisih: angka terpakai (yakin ≥ 0,5) dan bukan jenuh yang ditangani benar. */
const isScored = (r: GenRow) => r.usable && !r.satOk;

export function summarize(rows: GenRow[]): GenSummary {
  const scored = rows.filter(isScored);
  const abs = scored.map((r) => r.abs);
  const low = scored.filter((r) => r.truth <= 80);
  const satSet = rows.filter((r) => r.usable && (r.saturated || r.truth >= 75));
  const round = (v: number, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
  // Korelasi dihitung di semua skenario: apakah keyakinan turun saat angka meleset.
  const corr = pearson(
    rows.map((r) => r.confidence),
    rows.map((r) => r.abs),
  );
  return {
    n: rows.length,
    scored: scored.length,
    unsure: rows.filter((r) => !r.usable).length,
    maeAll: round(rows.reduce((a, r) => a + r.abs, 0) / Math.max(1, rows.length)),
    mae: round(abs.reduce((a, b) => a + b, 0) / Math.max(1, abs.length)),
    p90: round(quantile(abs, 0.9)),
    max: round(abs.length ? Math.max(...abs) : 0),
    within10: low.length ? low.filter((r) => r.abs <= 10).length / low.length : null,
    satAcc: satSet.length ? satSet.filter((r) => r.satOk).length / satSet.length : null,
    satN: satSet.length,
    meanConf: round(rows.reduce((a, r) => a + r.confidence, 0) / Math.max(1, rows.length), 2),
    corrConfErr: corr == null ? null : round(corr, 2),
  };
}

const BUCKETS: Record<string, (r: GenRow) => string> = {
  layout: (r) => VALUE_LABEL[r.layout],
  camHeight: (r) => (r.camHeight < 2.23 ? "2,10–2,23 m" : r.camHeight < 2.37 ? "2,23–2,37 m" : "2,37–2,50 m"),
  tilt: (r) => (r.tilt < -2 ? "−5° s.d. −2°" : r.tilt <= 2 ? "−2° s.d. +2°" : "+2° s.d. +5°"),
  light: (r) => VALUE_LABEL[r.light],
  palette: (r) => VALUE_LABEL[r.palette],
  luggage: (r) => (r.luggage < 0.14 ? "0–13%" : r.luggage < 0.27 ? "14–26%" : "27–40%"),
  spread: (r) => VALUE_LABEL[r.spread],
  passengers: (r) => (r.passengers <= 80 ? "0–80 org" : r.passengers <= 160 ? "81–160 org" : "161–240 org"),
};

export interface FactorRow {
  factor: string;
  value: string;
  n: number;
  mae: number;
}

/** MAE per nilai faktor, diurutkan dari yang terburuk. */
export function byFactor(rows: GenRow[]): FactorRow[] {
  const scored = rows.filter(isScored);
  const out: FactorRow[] = [];
  for (const [factor, fn] of Object.entries(BUCKETS)) {
    const groups = new Map<string, number[]>();
    for (const r of scored) {
      const k = fn(r);
      groups.set(k, [...(groups.get(k) ?? []), r.abs]);
    }
    for (const [value, xs] of groups)
      out.push({ factor: FACTOR_LABEL[factor], value, n: xs.length, mae: Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 });
  }
  return out.sort((a, b) => b.mae - a.mae);
}

export function worst(rows: GenRow[], k = 10): GenRow[] {
  return rows.filter(isScored).sort((a, b) => b.abs - a.abs).slice(0, k);
}

const CSV_COLS: (keyof GenRow)[] = ["seed", "layout", "camHeight", "tilt", "light", "palette", "luggage", "spread", "passengers", "truth", "measured", "err", "abs", "confidence", "usable", "saturated", "satOk"];
export function genCsv(rows: GenRow[]): string {
  return [CSV_COLS.join(","), ...rows.map((r) => CSV_COLS.map((c) => String(r[c])).join(","))].join("\n");
}

/* ───────────────────────── bus ke VisionDriver ───────────────────────── */

export interface GenMeasure {
  measured: number;
  confidence: number;
  saturated: boolean;
  thumb: string;
  raw?: GenRaw;
}

/** Diisi oleh runner; dibaca VisionDriver & GenProps tiap bingkai (tanpa React). */
export const genBus = {
  active: false,
  scenario: null as GenScenario | null,
  placement: null as Placement | null,
  /** Diselesaikan VisionDriver setelah 4 acuan + 4 bingkai diproses. */
  resolve: null as ((m: GenMeasure) => void) | null,
  /** Lampu baru berganti → tunggu transisi 400 ms. */
  holdUntil: 0,
};
