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
