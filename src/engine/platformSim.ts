import { seeded } from "@/lib/shot";
import { levelFor } from "@/engine/platformCue";
import { MAX_SHIFT } from "@/engine/platformCue";
import { APPROACH_SEC } from "@/engine/journey";

/** Jendela kedatangan penumpang (detik) sebelum kereta tiba. */
export const ARRIVAL_WINDOW_SEC = 180;

/**
 * Simulasi peron "tanpa vs dengan Isyarat Peron" (fungsi murni, seed tetap).
 *
 * Asumsi (selalu ditampilkan di UI):
 *  - `agents` penumpang tiba dalam 3 menit lewat tangga/akses peron.
 *  - Tanpa isyarat: tiap penumpang menunggu dekat titik masuknya,
 *    sebaran normal σ = 1 posisi gerbong.
 *  - Dengan isyarat: sebagian (`aware`) melihat layar peron dan bergeser ke
 *    gerbong terdekat yang lebih lega, MAKS 2 gerbong. Mereka memilih gerbong
 *    yang perkiraan bebannya (isi kereta + yang sudah menunggu di sana) lebih
 *    rendah dari posisi sekarang; sisanya berperilaku sama seperti tanpa isyarat.
 *  - Zona diam: layar peron berhenti memberi saran APPROACH_SEC detik sebelum kereta
 *    tiba (sama dengan aplikasi). Penumpang yang tiba di jendela itu tidak bergeser.
 *  - Saat kereta tiba, penumpang naik di posisinya. Penumpang turun diabaikan.
 *  - Indeks waktu naik = maks(penumpang naik per pintu) × 1,0 + 8 — indeks
 *    simulasi, bukan detik nyata. 3 pintu per sisi per gerbong.
 */
export type StairsPreset = "3-4" | "6-7" | "ends";

export interface PlatformSimInput {
  seed: number;
  agents: number;
  stairs: StairsPreset;
  aware: number; // 0..1
  /** Isi kereta per gerbong dari snapshot (0..1+), panjang = jumlah gerbong. */
  trainLoad: number[];
  /** Kepadatan yang TERLIHAT di layar peron (snapshot). Bawaan = trainLoad. */
  cueLoad?: number[];
  capacity?: number;
  doorsPerCar?: number;
  /** Bagian jendela kedatangan (0..1) mulai saat saran berhenti (zona diam). Bawaan dari APPROACH_SEC. */
  quietFrom?: number;
}

export interface SimAgent {
  /** Posisi masuk (tangga), dalam satuan posisi gerbong (0.5 .. N+0.5). */
  from: number;
  /** Posisi menunggu akhir. */
  to: number;
  /** Waktu tiba 0..1 (bagian dari 3 menit). */
  t: number;
  moved: boolean;
  /** Memperhatikan layar peron (sama di "tanpa" dan "dengan", hanya dipakai di "dengan"). */
  aware?: boolean;
}

export interface PlatformSimResult {
  agentsWithout: SimAgent[];
  agentsWith: SimAgent[];
  boardWithout: number[];
  boardWith: number[];
  loadWithout: number[]; // beban akhir per gerbong (0..)
  loadWith: number[];
  metricsWithout: SimMetrics;
  metricsWith: SimMetrics;
  /** Diagnostik: berapa yang memperhatikan, berapa yang tiba di zona diam, berapa yang bergeser. */
  counts: { aware: number; awareInQuiet: number; moved: number };
}

export interface SimMetrics {
  worstCar: number;
  worstLoad: number;
  bestCar: number;
  bestLoad: number;
  /** Selisih terpadat–terlega dalam poin persen. */
  gap: number;
  /** Indeks waktu naik (bukan detik nyata). */
  boardIndex: number;
}

export function stairPositions(preset: StairsPreset, cars: number): number[] {
  if (preset === "3-4") return [3.5];
  if (preset === "6-7") return [6.5];
  return [1.0, cars];
}

function gauss(rnd: () => number): number {
  // Box–Muller
  const u = Math.max(1e-9, rnd());
  const v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const carOf = (pos: number, n: number) => Math.min(n, Math.max(1, Math.round(pos)));

export function metrics(load: number[], board: number[], doorsPerCar: number): SimMetrics {
  let worst = 0;
  let best = 0;
  load.forEach((l, i) => {
    if (l > load[worst]) worst = i;
    if (l < load[best]) best = i;
  });
  const maxPerDoor = Math.max(...board.map((b) => b / doorsPerCar));
  return {
    worstCar: worst + 1,
    worstLoad: load[worst],
    bestCar: best + 1,
    bestLoad: load[best],
    gap: Math.round((load[worst] - load[best]) * 100),
    boardIndex: Math.round(maxPerDoor * 1.0 + 8),
  };
}

export function simulatePlatform(input: PlatformSimInput): PlatformSimResult {
  const n = input.trainLoad.length;
  const cap = input.capacity ?? 200;
  const doors = input.doorsPerCar ?? 3;
  const stairs = stairPositions(input.stairs, n);
  const rnd = seeded(input.seed);

  // Posisi dasar dipakai bersama → perbandingan adil (seed sama).
  const base: SimAgent[] = [];
  for (let i = 0; i < input.agents; i++) {
    const from = stairs[Math.floor(rnd() * stairs.length)];
    const to = Math.min(n + 0.49, Math.max(0.51, from + gauss(rnd)));
    base.push({ from, to, t: rnd(), moved: false });
  }
  const awareRoll = base.map(() => rnd());
  base.sort((a, b) => a.t - b.t);
  // Undian "memperhatikan" per agen (urutan undian sama seperti versi sebelumnya → hasil dapat dibandingkan).
  base.forEach((a, i) => (a.aware = awareRoll[i] < input.aware));
  const quietFrom = input.quietFrom ?? 1 - APPROACH_SEC / ARRIVAL_WINDOW_SEC;

  const boardWithout = new Array(n).fill(0);
  for (const a of base) boardWithout[carOf(a.to, n) - 1]++;

  // Dengan isyarat: penumpang yang memperhatikan bergeser, maks 2 gerbong.
  // Yang tidak memperhatikan tetap di posisinya; yang memperhatikan (urut
  // waktu tiba) memilih gerbong terdekat berstatus lebih lega yang perkiraan
  // bebannya lebih rendah dari posisinya sekarang.
  const level = (input.cueLoad ?? input.trainLoad).map((r) => levelFor(r));
  const waiting = new Array(n).fill(0);
  base.forEach((a) => waiting[carOf(a.to, n) - 1]++);
  const projected = (k: number) => input.trainLoad[k - 1] * cap + waiting[k - 1];
  const agentsWith: SimAgent[] = base.map((a) => {
    const here = carOf(a.to, n);
    // Tidak memperhatikan, atau tiba saat zona diam (layar: "tetap di posisi") → tidak bergeser.
    if (!a.aware || a.t >= quietFrom) return { ...a };
    let target = here;
    for (let d = 1; d <= MAX_SHIFT; d++) {
      for (const k of [here - d, here + d]) {
        if (k < 1 || k > n) continue;
        if (level[k - 1] >= level[here - 1]) continue; // hanya ke gerbong yang statusnya lebih lega
        if (projected(k) + 1 < projected(target) - (target === here ? 0 : 1)) target = k;
      }
    }
    if (target === here) return { ...a };
    waiting[here - 1]--;
    waiting[target - 1]++;
    const jitter = (a.to - here) * 0.6;
    return { ...a, to: target + jitter, moved: true };
  });

  const boardWith = new Array(n).fill(0);
  for (const a of agentsWith) boardWith[carOf(a.to, n) - 1]++;
  const loadWithout = input.trainLoad.map((r, i) => r + boardWithout[i] / cap);
  const loadWith = input.trainLoad.map((r, i) => r + boardWith[i] / cap);
  return {
    agentsWithout: base,
    agentsWith,
    boardWithout,
    boardWith,
    loadWithout,
    loadWith,
    metricsWithout: metrics(loadWithout, boardWithout, doors),
    metricsWith: metrics(loadWith, boardWith, doors),
    counts: {
      aware: base.filter((a) => a.aware).length,
      awareInQuiet: base.filter((a) => a.aware && a.t >= quietFrom).length,
      moved: agentsWith.filter((a) => a.moved).length,
    },
  };
}
