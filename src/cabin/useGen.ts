import { create } from "zustand";
import { Crowd } from "@/cabin/crowd";
import { crowdRef } from "@/cabin/shared";
import { useCabinLab } from "@/cabin/useCabinLab";
import {
  byFactor,
  genBus,
  makeRow,
  makeScenarios,
  placeScenario,
  summarize,
  type GenMeasure,
  type GenRow,
} from "@/cabin/generalization";

interface GenState {
  open: boolean;
  running: boolean;
  total: number;
  done: number;
  rows: GenRow[];
  startedAt: number;
  finishedAt: number;
  cancelled: boolean;
  setOpen: (o: boolean) => void;
  start: (n: number) => Promise<void>;
  cancel: () => void;
}

const LIGHT_ORDER = { day: 0, glare: 1, night: 2 } as const;

/** Hasil terakhir untuk skrip Playwright (docs/generalization). */
export function exportResult(rows: GenRow[]) {
  return {
    note: "Uji generalisasi Lab Kamera THEMIS · data simulasi · seed uji mulai 10000 (kalibrasi 0–999)",
    generatedAt: new Date().toISOString(),
    summary: summarize(rows),
    byFactor: byFactor(rows),
    rows: rows.map(({ thumb, ...r }) => (void thumb, r)),
  };
}

export const useGen = create<GenState>((set, get) => ({
  open: false,
  running: false,
  total: 0,
  done: 0,
  rows: [],
  startedAt: 0,
  finishedAt: 0,
  cancelled: false,
  setOpen: (open) => set({ open }),
  cancel: () => set({ cancelled: true }),
  start: async (n) => {
    if (get().running) return;
    // Lampu dikelompokkan agar transisi cahaya (400 ms) hanya terjadi 2×; hasil tidak bergantung urutan.
    const scs = makeScenarios(n).sort((a, b) => LIGHT_ORDER[a.light] - LIGHT_ORDER[b.light]);
    set({ running: true, total: n, done: 0, rows: [], cancelled: false, startedAt: performance.now(), finishedAt: 0 });
    genBus.active = true;
    const rows: GenRow[] = [];
    try {
      for (let i = 0; i < scs.length; i++) {
        if (get().cancelled || !useCabinLab.getState().open) break;
        const sc = scs[i];
        if (useCabinLab.getState().lighting !== sc.light) {
          useCabinLab.getState().setLighting(sc.light);
          genBus.holdUntil = performance.now() + 520;
        }
        const p = placeScenario(sc);
        const crowd = new Crowd();
        crowd.frozen = true;
        crowd.agents = p.agents;
        crowd.target = p.agents.length;
        crowdRef.current = crowd;
        genBus.placement = p;
        const m = await new Promise<GenMeasure | null>((res) => {
          genBus.resolve = res;
          genBus.scenario = sc;
          // pengaman: bila kanvas berhenti (tab disembunyikan / Lab ditutup) jangan menggantung selamanya
          const chk = setInterval(() => {
            if (!useCabinLab.getState().open || get().cancelled) {
              clearInterval(chk);
              genBus.resolve = null;
              res(null);
            } else if (genBus.resolve == null) clearInterval(chk);
          }, 300);
        });
        if (!m) break;
        rows.push({ ...makeRow(sc, p.count, m.measured, m.confidence, m.saturated), thumb: m.thumb });
        if (i % 4 === 3 || i === scs.length - 1) set({ done: rows.length, rows: [...rows] });
        await new Promise((r) => setTimeout(r, 0)); // beri napas ke browser
      }
    } finally {
      genBus.active = false;
      genBus.scenario = null;
      genBus.placement = null;
      genBus.resolve = null;
      set({ running: false, done: rows.length, rows: [...rows], finishedAt: performance.now() });
      if (rows.length > 0) (window as unknown as Record<string, unknown>).__genResult = exportResult(rows);
      // Kembalikan kabin seperti semula (isi sesuai data gerbong, cahaya siang).
      useCabinLab.getState().reset();
    }
  },
}));
