import { describe, expect, it } from "vitest";
import { simulatePlatform, type StairsPreset } from "@/engine/platformSim";
import { SCENARIOS } from "@/engine/scenarios";

const load = SCENARIOS.peak_hour.cars.map((r) => r * 0.6);

describe("simulasi peron", () => {
  it("tanpa isyarat: sebaran mengikuti tangga", () => {
    const r = simulatePlatform({ seed: 1, agents: 600, stairs: "3-4", aware: 0, trainLoad: load });
    const top = r.boardWithout.indexOf(Math.max(...r.boardWithout)) + 1;
    expect([3, 4]).toContain(top);
    const r2 = simulatePlatform({ seed: 1, agents: 600, stairs: "6-7", aware: 0, trainLoad: load });
    const top2 = r2.boardWithout.indexOf(Math.max(...r2.boardWithout)) + 1;
    expect([6, 7]).toContain(top2);
    expect(r.boardWithout.reduce((a, b) => a + b, 0)).toBe(600);
  });

  it("aware = 0 → hasil dengan dan tanpa isyarat sama", () => {
    const r = simulatePlatform({ seed: 3, agents: 600, stairs: "3-4", aware: 0, trainLoad: load });
    expect(r.boardWith).toEqual(r.boardWithout);
  });

  it("aware > 0 → selisih terpadat–terlega tidak naik", () => {
    for (const stairs of ["3-4", "6-7", "ends"] as StairsPreset[]) {
      for (const aware of [0.1, 0.25, 0.6]) {
        for (let seed = 1; seed <= 20; seed++) {
          for (const trainLoad of [load, SCENARIOS.imbalanced.cars.map((x) => x * 0.5), SCENARIOS.normal.cars]) {
            const r = simulatePlatform({ seed, agents: 600, stairs, aware, trainLoad });
            expect(r.metricsWith.gap).toBeLessThanOrEqual(r.metricsWithout.gap);
          }
        }
      }
    }
  });

  it("tidak ada yang bergeser lebih dari 2 gerbong", () => {
    const r = simulatePlatform({ seed: 9, agents: 600, stairs: "ends", aware: 0.6, trainLoad: load });
    r.agentsWith.forEach((a, i) => {
      expect(Math.abs(Math.round(a.to) - Math.round(r.agentsWithout[i].to))).toBeLessThanOrEqual(2);
    });
  });
});

describe("simulasi peron: agen yang memperhatikan mengikuti layar", () => {
  const levelOf = (r: number) => (r < 0.4 ? 1 : r < 0.7 ? 2 : 3);

  it("bila ada gerbong lebih lega ≤ 2 gerbong dari tangga, agen yang memperhatikan pindah ke sana", () => {
    // tangga di 3–4; gerbong 5 Lega, sisanya Padat
    const cue = [0.9, 0.9, 0.9, 0.9, 0.2, 0.9, 0.9, 0.9, 0.9, 0.9];
    const r = simulatePlatform({ seed: 5, agents: 600, stairs: "3-4", aware: 0.25, trainLoad: cue.map((x) => x * 0.6), cueLoad: cue });
    expect(r.counts.moved).toBeGreaterThan(30);
    expect(r.boardWith[4]).toBeGreaterThan(r.boardWithout[4]);
    expect(r.metricsWith.worstLoad).toBeLessThan(r.metricsWithout.worstLoad);
    r.agentsWith.forEach((a, i) => {
      const from = Math.round(r.agentsWithout[i].to);
      const to = Math.round(a.to);
      if (!a.moved) return expect(to).toBe(from);
      expect(a.aware).toBe(true); // hanya yang memperhatikan
      expect(Math.abs(to - from)).toBeLessThanOrEqual(2); // maks 2 gerbong
      expect(levelOf(cue[to - 1])).toBeLessThan(levelOf(cue[from - 1])); // ke status yang lebih lega
    });
  });

  it("zona diam: yang tiba saat saran berhenti tidak bergeser", () => {
    const cue = [0.9, 0.9, 0.9, 0.9, 0.2, 0.9, 0.9, 0.9, 0.9, 0.9];
    const r = simulatePlatform({ seed: 5, agents: 600, stairs: "3-4", aware: 1, trainLoad: cue.map((x) => x * 0.6), cueLoad: cue });
    expect(r.counts.awareInQuiet).toBeGreaterThan(0);
    const quietFrom = 1 - 30 / 180;
    r.agentsWith.forEach((a) => {
      if (a.t >= quietFrom) expect(a.moved).toBe(false);
    });
    const none = simulatePlatform({ seed: 5, agents: 600, stairs: "3-4", aware: 1, trainLoad: cue.map((x) => x * 0.6), cueLoad: cue, quietFrom: 0 });
    expect(none.boardWith).toEqual(none.boardWithout);
  });

  it("Jam Sibuk, tangga 3–4: tidak ada gerbong lebih lega ≤ 2 dari gerbong 2–4, jadi metrik tidak berubah (bukan bug)", () => {
    const cue = SCENARIOS.peak_hour.cars;
    const r = simulatePlatform({ seed: 12, agents: 600, stairs: "3-4", aware: 0.25, trainLoad: cue.map((x) => x * 0.6), cueLoad: cue });
    r.agentsWith.forEach((a, i) => {
      const from = Math.round(r.agentsWithout[i].to);
      if (from <= 4) expect(a.moved).toBe(false);
    });
    expect(r.counts.moved).toBeGreaterThan(0); // yang di gerbong 5–6 tetap bergeser ke 7–8
    expect(r.boardWith).not.toEqual(r.boardWithout);
    expect(r.metricsWith).toEqual(r.metricsWithout);
  });
});
