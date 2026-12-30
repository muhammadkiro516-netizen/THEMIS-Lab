import { FOLLOW, simulate } from "@/three/peron/sim";

/**
 * Tiga cara memakai data kepadatan yang sama, di peron dan kereta yang sama persis:
 *   none  : tidak ada saran
 *   chase : semua yang ikut memilih gerbong terkosong di dekatnya, dari data yang sama
 *   share : THEMIS membagi orang satu per satu, dan hanya memindah bila ia sendiri lebih lega
 * Jangkauan jalannya sama (dua gerbong). Fungsi murni, diuji di compare.test.ts.
 */
export type Way = "none" | "chase" | "share";

export function compare(cars: number, follow: number, seed: number): Record<Way, number[]> {
  const x = simulate(cars, false, seed);
  const door = (woman: boolean, p: number) => (woman ? Math.min(p, cars - 1) : Math.max(1, Math.min(p, cars - 2)));
  const joins = (id: number) => ((id * 7919 + seed * 31) % 170) / 170 < follow;
  const run = (way: Way) => {
    const seat = x.figures.map((f) => door(f.woman, f.start));
    const live = x.before.slice();
    seat.forEach((c) => (live[c] += 1));
    if (way !== "none")
      x.figures.forEach((f, i) => {
        if (!joins(f.id)) return;
        const here = seat[i];
        const known = way === "share" ? live : x.before;
        let best = here;
        let gain = 1;
        for (let j = Math.max(0, f.start - 2); j <= Math.min(cars - 1, f.start + 2); j++) {
          if (door(f.woman, j) !== j) continue;
          const g = known[here] - known[j] - (way === "share" && j !== here ? 1 : 0);
          if (g > gain) {
            gain = g;
            best = j;
          }
        }
        live[here]--;
        live[best]++;
        seat[i] = best;
      });
    const load = x.before.slice();
    seat.forEach((c) => (load[c] += 1));
    return load;
  };
  return { none: run("none"), chase: run("chase"), share: run("share") };
}

/** Rata-rata gerbong terpenuh, dan berapa kereta yang jadi lebih buruk daripada tanpa saran. */
export function average(cars: number, follow = FOLLOW, trains = 2000) {
  const sum = { none: 0, chase: 0, share: 0 };
  const worse = { chase: 0, share: 0 };
  for (let s = 1; s <= trains; s++) {
    const r = compare(cars, follow, s);
    const m = { none: Math.max(...r.none), chase: Math.max(...r.chase), share: Math.max(...r.share) };
    sum.none += m.none;
    sum.chase += m.chase;
    sum.share += m.share;
    if (m.chase > m.none + 0.001) worse.chase++;
    if (m.share > m.none + 0.001) worse.share++;
  }
  return { none: sum.none / trains, chase: sum.chase / trains, share: sum.share / trains, worse };
}
