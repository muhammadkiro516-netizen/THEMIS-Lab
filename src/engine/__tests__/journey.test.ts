import { describe, expect, it } from "vitest";
import {
  adviceAllowed,
  advance,
  initialJourney,
  isQuiet,
  isStale,
  runTime,
  type JourneyEvent,
  type JourneyState,
} from "@/engine/journey";
import { STATIONS } from "@/engine/stations";

function runUntil(s: JourneyState, pred: (s: JourneyState, ev: JourneyEvent[]) => boolean, step = 0.5, max = 4000) {
  let st = s;
  const all: JourneyEvent[] = [];
  for (let i = 0; i < max; i++) {
    const r = advance(st, step, 1);
    st = r.state;
    all.push(...r.events);
    if (pred(st, r.events)) return { st, all };
  }
  throw new Error("tidak tercapai");
}

describe("journey", () => {
  it("waktu tempuh antarstasiun 90–240 dtk", () => {
    for (let i = 0; i < STATIONS.length - 1; i++) {
      const t = runTime(i, i + 1);
      expect(t).toBeGreaterThanOrEqual(90);
      expect(t).toBeLessThanOrEqual(240);
    }
  });

  it("urutan fase benar", () => {
    let s = initialJourney(7, 1, 0);
    const phases: string[] = [s.phase];
    for (let i = 0; i < 2000 && phases.length < 9; i++) {
      s = advance(s, 0.5, 1).state;
      if (s.phase !== phases[phases.length - 1]) phases.push(s.phase);
    }
    expect(phases.slice(0, 9)).toEqual([
      "DEPARTING", "RUNNING", "APPROACH", "DWELL", "DEPARTING", "RUNNING", "APPROACH", "DWELL", "DEPARTING",
    ]);
  });

  it("event berurutan dalam satu langkah besar", () => {
    const s = initialJourney(7, 1, 0);
    const { events } = advance(s, s.segmentRun + 45, 1);
    expect(events).toEqual(["snapshot", "approach", "arrived", "doors-open", "doors-closed"]);
  });

  it("adviceAllowed false di APPROACH & DWELL, true di RUNNING > 30 dtk", () => {
    const s0 = initialJourney(7, 1, 0);
    const running = runUntil(s0, (s) => s.phase === "RUNNING").st;
    expect(running.timeToArrival).toBeGreaterThan(30);
    expect(adviceAllowed(running)).toBe(true);
    const approach = runUntil(running, (s) => s.phase === "APPROACH").st;
    expect(adviceAllowed(approach)).toBe(false);
    expect(isQuiet(approach)).toBe(true);
    const dwell = runUntil(approach, (s) => s.phase === "DWELL").st;
    expect(adviceAllowed(dwell)).toBe(false);
    expect(isQuiet(dwell)).toBe(true);
    expect(adviceAllowed(s0)).toBe(false); // DEPARTING: masih mengukur
  });

  it("snapshot hanya berubah setelah doors-closed, tidak berubah selama DWELL", () => {
    const s0 = initialJourney(7, 1, 0);
    const a = runUntil(s0, (s) => s.phase === "DWELL").st;
    const snap = a.snapshotAt;
    expect(snap).not.toBeNull();
    let s = a;
    while (s.phase === "DWELL") {
      s = advance(s, 0.5, 1).state;
      if (s.phase === "DWELL") expect(s.snapshotAt).toBe(snap);
    }
    // setelah pintu tertutup: DEPARTING dulu (8 dtk), lalu snapshot baru
    expect(s.phase).toBe("DEPARTING");
    expect(s.snapshotAt).toBe(snap);
    const r = runUntil(s, (_st, ev) => ev.includes("snapshot")).st;
    expect(r.snapshotAt).not.toBe(snap);
  });

  it("isStale true setelah melewati satu antarstasiun", () => {
    expect(isStale(100, 150, 120)).toBe(false);
    expect(isStale(100, 221, 120)).toBe(true);
  });

  it("berbalik arah di stasiun akhir", () => {
    let s = initialJourney(STATIONS.length - 2, 1, 0);
    s = runUntil(s, (_st, ev) => ev.includes("doors-closed")).st;
    expect(s.fromIndex).toBe(STATIONS.length - 1);
    expect(s.toIndex).toBe(STATIONS.length - 2);
    expect(s.direction).toBe(-1);
  });

  it("kecepatan 6× sama dengan 6 langkah 1×", () => {
    const s = initialJourney(7, 1, 0);
    const a = advance(s, 10, 6).state;
    const b = advance(s, 60, 1).state;
    expect(a.timeToArrival).toBeCloseTo(b.timeToArrival, 6);
    expect(a.phase).toBe(b.phase);
  });
});
