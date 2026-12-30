/**
 * Aturan meratakan isi di dalam kereta. Gerbong itu satu garis lurus, jadi orang hanya
 * pindah ke gerbong tepat di sebelahnya. Kembar dari public/app/rata.js (dijaga rata.test.ts).
 *
 * isi  = persen dari 200 orang per gerbong, depan ke belakang.
 * shut = sambungan yang tidak bisa dilewati (i = antara gerbong i dan i+1).
 */
export const START = 20; // mulai bila selisih dengan sebelahnya 20 poin
export const CEIL = 120; // gerbong tujuan tidak pernah dibuat lebih dari ini
export const STOP = 150; // di atas ini semua ajakan berhenti, petugas yang bekerja
export const FULL = 85;
export const ALL = 110; // rata-rata kereta segini berarti semua penuh: tidak ada tempat untuk dituju

export interface Move { from: number; to: number; n: number; women: boolean }
/** 0 tenang, 1 ada yang penuh, 2 beberapa penuh, 3 semua penuh, 4 terlalu sesak. */
export type Level = 0 | 1 | 2 | 3 | 4;
export interface Plan { level: Level; q: number[]; after: number[]; moves: Move[]; max: number; mean: number }

const wide = (v: number) => (v <= 100 ? 20 : v <= 120 ? 12 : v <= STOP ? 5 : 0);
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

export function plan(load: number[], shut: number[] = []): Plan {
  const n = load.length;
  const q: number[] = Array(n - 1).fill(0);
  const max = Math.max(...load);
  const mean = avg(load);
  if (max <= STOP && mean < ALL)
    for (let a = 0; a < n; a++) {
      let b = a;
      while (b < n - 1 && !shut.includes(b)) b++;
      const m = avg(load.slice(a, b + 1));
      let f = 0;
      for (let i = a; i < b; i++) {
        f += load[i] - m;
        const s = f > 0 ? i : i + 1;
        const t = f > 0 ? i + 1 : i;
        const d = load[s] - load[t];
        if (d < START || load[s] < FULL) continue;
        const k = Math.floor(Math.min(Math.abs(f) * 2, d, (CEIL - load[t]) * 2, wide(load[s])));
        if (k >= 4) q[i] = f > 0 ? k : -k;
      }
      a = b;
    }
  const after = load.map((v, i) => v - (q[i] || 0) / 2 + (i ? q[i - 1] / 2 : 0));
  const over = load.filter((v) => v >= 100).length;
  const move = q.some(Boolean);
  const level: Level = max > STOP ? 4 : max < FULL ? 0 : !move ? (mean >= 90 || over >= n / 2 ? 3 : 0) : over >= 3 ? 2 : 1;
  const moves = q
    .map((k, i) => (k ? { from: k > 0 ? i : i + 1, to: k > 0 ? i + 1 : i, n: Math.abs(k), women: (k > 0 ? i + 1 : i) === 0 || (k > 0 ? i + 1 : i) === n - 1 } : null))
    .filter((x): x is Move => !!x)
    .sort((x, y) => load[x.to] - load[y.to]);
  return { level, q, after, moves, max, mean };
}
