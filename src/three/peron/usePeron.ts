import { create } from "zustand";
import { useThemisStore } from "@/store/useThemisStore";
import { CAR_STRIDE, carX } from "@/three/models";
import { simulate, type Outcome } from "@/three/peron/sim";

/**
 * "Peron Hidup": satu kedatangan kereta diputar dua kali dari peron yang sama
 * persis, sekali tanpa dan sekali dengan THEMIS, lalu hasilnya dibandingkan.
 */
export type Act = "tanpa" | "dengan";
export type Phase = "tunggu" | "isyarat" | "jalan" | "datang" | "naik" | "hasil" | "banding";

/** Lama tiap babak, detik. */
const PLAN: Record<Act, [Phase, number][]> = {
  tanpa: [["tunggu", 3.5], ["datang", 3.6], ["naik", 4.6], ["hasil", 3.4]],
  dengan: [["tunggu", 2], ["isyarat", 3], ["jalan", 5], ["datang", 3.6], ["naik", 4], ["hasil", 2.4], ["banding", Infinity]],
};
export const CARS = 10;

interface PeronState {
  on: boolean;
  act: Act;
  phase: Phase;
  paused: boolean;
  seed: number;
  out: Record<Act, Outcome>;
  start: (act?: Act) => void;
  again: () => void;
  stop: () => void;
  togglePause: () => void;
}
/** Dibaca tiap bingkai oleh scene, tanpa memicu render React. */
export const peronClock = { i: 0, t: 0, dur: 1, trainX: 0 };

const both = (seed: number) => ({ tanpa: simulate(CARS, false, seed), dengan: simulate(CARS, true, seed) });

export const usePeron = create<PeronState>((set, get) => ({
  on: false,
  act: "tanpa",
  phase: "tunggu",
  paused: false,
  seed: 7,
  out: both(7),
  start: (act = "tanpa") => {
    enter(act, 0);
    set({ on: true, act, phase: PLAN[act][0][0], paused: false });
    const s = useThemisStore.getState();
    s.setFleet(get().out[act].before.map((v) => v / 100));
    s.setViewMode("3d");
    shoot(act, PLAN[act][0][0]);
  },
  again: () => {
    const seed = get().seed + 1;
    set({ seed, out: both(seed) });
    get().start("tanpa");
  },
  stop: () => {
    peronClock.trainX = 0;
    set({ on: false, phase: "tunggu", act: "tanpa" });
    useThemisStore.getState().setScenario(useThemisStore.getState().scenario);
  },
  togglePause: () => set({ paused: !get().paused }),
}));

/** Sudut kamera per babak: kamera selalu pergi ke tempat kejadiannya. */
function shoot(act: Act, phase: Phase) {
  const o = usePeron.getState().out[act];
  const worst = carX(o.after.indexOf(Math.max(...o.after)) + 1);
  const s = CAR_STRIDE;
  const stairs = carX(1) + 8 * s;
  const end = carX(1) + 10 * s;
  const shots: Record<Phase, [[number, number, number], [number, number, number], number]> = {
    tunggu: [[stairs - 7, 5.6, 16.5], [stairs - 1, 0.6, 2.4], 1.4],
    isyarat: [[stairs - 9, 8.4, 18], [stairs - 4, 0.3, 3.2], 1.6],
    jalan: [[stairs - 14, 7, 18.5], [stairs - 7, 0.4, 3], 3.2],
    datang: [[stairs + 6, 4.2, 15.5], [stairs - 7, 0.9, 0.6], 2],
    naik: act === "tanpa" ? [[end - 0.5, 4.4, 11.5], [end - 3.2, 0.7, 1.8], 1.8] : [[stairs - 10, 5.4, 16], [stairs - 5, 0.6, 1.4], 1.8],
    hasil: [[worst + 3, 4.6, 14], [worst, 1.3, 0.4], 1.4],
    banding: [[-2, 7.6, 24.5], [3.5, 0.5, 1.6], 2.2],
  };
  const [pos, target, dur] = shots[phase];
  useThemisStore.getState().focusCamera({ kind: "shot", pos, target, dur });
}

function enter(act: Act, i: number) {
  peronClock.i = i;
  peronClock.t = 0;
  peronClock.dur = PLAN[act][i][1];
}

/** Majukan cerita. Dipanggil dari useFrame. */
export function tickPeron(dt: number) {
  const s = usePeron.getState();
  if (!s.on || s.paused) return;
  peronClock.t += dt;
  if (s.phase === "naik") {
    // Isi gerbong naik bersama orang yang masuk, dalam empat langkah.
    const k = Math.min(4, Math.floor((peronClock.t / peronClock.dur) * 5));
    if (k !== lastStep) {
      lastStep = k;
      const o = s.out[s.act];
      useThemisStore.getState().setFleet(o.before.map((b, i) => (b + ((o.after[i] - b) * k) / 4) / 100));
    }
  }
  if (peronClock.t < peronClock.dur) return;
  lastStep = -1;
  const next = peronClock.i + 1;
  if (next < PLAN[s.act].length) {
    enter(s.act, next);
    usePeron.setState({ phase: PLAN[s.act][next][0] });
    shoot(s.act, PLAN[s.act][next][0]);
  } else if (s.act === "tanpa") {
    enter("dengan", 0);
    usePeron.setState({ act: "dengan", phase: "tunggu" });
    shoot("dengan", "tunggu");
    useThemisStore.getState().setFleet(s.out.dengan.before.map((v) => v / 100));
  }
}
let lastStep = -1;

/** Uji berulang: 200 kedatangan acak, langsung dihitung di browser. */
export function manyArrivals(n = 200) {
  let a = 0;
  let b = 0;
  let doorA = 0;
  let doorB = 0;
  let worse = 0;
  for (let s = 1; s <= n; s++) {
    const x = simulate(CARS, false, s * 31);
    const y = simulate(CARS, true, s * 31);
    a += x.fullest;
    b += y.fullest;
    doorA += x.noDoor;
    doorB += y.noDoor;
    if (y.fullest > x.fullest) worse++;
  }
  return { n, a: a / n, b: b / n, doorA: doorA / n, doorB: doorB / n, worse };
}
