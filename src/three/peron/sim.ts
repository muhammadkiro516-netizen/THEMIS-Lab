/**
 * Peron hidup: satu kedatangan, dua dunia (tanpa dan dengan THEMIS).
 * Fungsi murni tanpa three.js supaya bisa diuji. Semua angka adalah asumsi simulasi:
 * 12 posisi gerbong, tangga di posisi 3 dan 9, 340 penumpang, 30% mengikuti saran.
 * Gerbong pertama dan terakhir khusus wanita, jadi penumpang pria tidak pernah diarahkan ke sana.
 */
export const SLOTS = 12;
export const RIDERS = 340;
/** Satu sosok di layar mewakili dua penumpang. */
export const PER_FIGURE = 2;
export const FOLLOW = 0.3;
const CAP = 200;

export interface Figure {
  id: number;
  /** Tempat berdiri awal (0..11) dan tempat akhir sebelum kereta datang. */
  start: number;
  stand: number;
  /** Gerbong yang dinaiki. */
  board: number;
  follows: boolean;
  woman: boolean;
  /** Posisi halus di dalam petaknya, −0.5..0.5 dan 0..1. */
  dx: number;
  dz: number;
}
export interface Outcome {
  figures: Figure[];
  /** Isi gerbong saat datang dan sesudah semua naik, dalam persen kapasitas nominal. */
  before: number[];
  after: number[];
  fullest: number;
  /** Penumpang yang berdiri di tempat tanpa pintu saat kereta berhenti. */
  noDoor: number;
  moved: number;
}

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const raw = Array.from({ length: SLOTS }, (_, x) => Math.exp(-Math.abs(x - 2) / 1.6) + Math.exp(-Math.abs(x - 8) / 1.6));
const sum = raw.reduce((a, b) => a + b, 0);
/** Orang menumpuk di dekat dua tangga. */
export const WAIT = raw.map((v) => v / sum);

export function simulate(cars: number, themis: boolean, seed = 7): Outcome {
  const r = rng(seed);
  const before = Array.from({ length: cars }, (_, x) =>
    Math.round(46 + 14 * Math.exp(-(((x - 2) / 2) ** 2)) + 9 * Math.exp(-(((x - 8) / 2) ** 2)) + (r() - 0.5) * 14),
  );
  const n = RIDERS / PER_FIGURE;
  const figures: Figure[] = [];
  // Sebaran kuota (bukan undian) supaya kedua dunia memulai dari peron yang sama persis.
  let acc = 0;
  let made = 0;
  for (let s = 0; s < SLOTS; s++) {
    acc += WAIT[s] * n;
    while (made < Math.round(acc)) {
      figures.push({ id: made, start: s, stand: s, board: 0, follows: r() < FOLLOW, woman: r() < 0.5, dx: r() - 0.5, dz: r() });
      made++;
    }
  }
  /** Pintu terdekat yang boleh dinaiki orang ini. */
  const door = (f: { woman: boolean }, s: number) => (f.woman ? Math.min(s, cars - 1) : Math.max(1, Math.min(s, cars - 2)));
  const step = (PER_FIGURE / CAP) * 100;
  const load = before.slice();
  for (const f of figures) load[door(f, f.start)] += step;
  if (themis) {
    const order = figures.filter((f) => f.follows).sort((a, b) => ((a.id * 7919) % n) - ((b.id * 7919) % n));
    for (const f of order) {
      const here = door(f, f.start);
      let best = f.start;
      // Pindah hanya bila orang itu sendiri diperkirakan lebih longgar, atau tempatnya tidak punya pintu.
      let gain = f.start >= cars ? -Infinity : 1;
      for (let j = Math.max(0, f.start - 2); j <= Math.min(cars - 1, f.start + 2); j++) {
        if (j === f.start || door(f, j) !== j) continue;
        const g = load[here] - (load[j] + (j === here ? 0 : step));
        if (g > gain) {
          gain = g;
          best = j;
        }
      }
      if (best !== f.start) {
        load[here] -= step;
        load[best] += step;
        f.stand = best;
      }
    }
  }
  for (const f of figures) f.board = door(f, f.stand);
  const after = before.slice();
  for (const f of figures) after[f.board] += step;
  return {
    figures,
    before,
    after: after.map(Math.round),
    fullest: Math.round(Math.max(...after)),
    noDoor: figures.filter((f) => f.stand >= cars).length * PER_FIGURE,
    moved: figures.filter((f) => f.stand !== f.start).length * PER_FIGURE,
  };
}
