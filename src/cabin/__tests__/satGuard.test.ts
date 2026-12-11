import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { bestCar, cueFor, signTarget } from "@/engine/platformCue";
import { rankTargets } from "@/engine/redistribution";
import { SAT_GUARD, satGuardTrips, zoneFreeFloor } from "@/cabin/vision";
import { evalCar, evaluate, isRecommendable } from "@/cabin/genEval";
import type { GenRow } from "@/cabin/generalization";
import { seeded } from "@/lib/shot";

const rows = (f: string): GenRow[] =>
  JSON.parse(readFileSync(resolve(__dirname, "../../../docs/generalization", f), "utf8")).rows;

describe("gerbong ≥100% tidak pernah jadi bestCar", () => {
  it("cue ≥100% tidak pernah dipilih, apa pun gerbong lainnya", () => {
    const r = seeded(7);
    for (let t = 0; t < 2000; t++) {
      const ratios = Array.from({ length: 10 }, () => r() * 1.3);
      const cues = ratios.map((v, i) => cueFor(v, 0.5 + r() * 0.5, { carId: i + 1 }));
      const best = bestCar(cues);
      if (best != null) expect(ratios[best - 1]).toBeLessThan(1);
      for (let p = 1; p <= 10; p++) {
        const tgt = signTarget(cues, p);
        if (tgt != null) expect(ratios[tgt - 1]).toBeLessThan(1);
      }
    }
  });

  it("semua gerbong ≥100% → tidak ada bestCar", () => {
    const cues = [1.0, 1.05, 1.2, 1.3].map((v, i) => cueFor(v, 0.9, { carId: i + 1 }));
    expect(bestCar(cues)).toBeNull();
  });

  it("gerbong Padat atau terkunci jenuh tidak pernah direkomendasikan", () => {
    const cues = [
      cueFor(0.72, 0.9, { carId: 1 }),
      cueFor(0.3, 0.9, { carId: 2, saturated: true }), // terkunci pengaman kamera
      cueFor(0.55, 0.9, { carId: 3 }), // ≥ ambang kepadatan → terkunci
      cueFor(0.38, 0.9, { carId: 4 }),
    ];
    expect(bestCar(cues)).toBe(4);
    expect(bestCar(cues.slice(0, 3))).toBeNull();
    const car = (carId: number, occupancyRatio: number) => ({ carId, occupancyRatio, densityIndicator: "PADAT" });
    // dasbor: gerbong ≥75% (Padat / terkunci) tidak pernah jadi tujuan walau selisihnya besar
    expect(rankTargets([car(1, 0.99), car(2, 0.75)], car(1, 0.99))).toHaveLength(0);
  });

  it("pengaman mengunci bila lantai bebas zona terpadat < ambang ATAU kepadatan ≥ ambang", () => {
    expect(satGuardTrips(SAT_GUARD.minFreeFloor - 0.01, 0.2)).toBe(true);
    expect(satGuardTrips(0.9, SAT_GUARD.maxDensity)).toBe(true);
    expect(satGuardTrips(0.9, SAT_GUARD.maxDensity - 0.01)).toBe(false);
    // kamera tidak yakin tidak ikut menentukan zona terpadat
    expect(zoneFreeFloor([0.99, 0.2], [0.3, 0.9])).toBeCloseTo(0.8);
  });

  it("pipeline digital twin, seed uji 10000–10199: tak satu pun gerbong ≥100% jadi bestCar atau tujuan papan", () => {
    const test = rows("raw_test.json");
    expect(Math.min(...test.map((r) => r.seed))).toBe(10000);
    const e = evaluate(test, "sesudah", SAT_GUARD);
    expect(e.danger.bestGe100).toBe(0);
    expect(e.danger.signGe100).toBe(0);
    expect(e.danger.ge100AsLega).toBe(0);
    for (const r of test.filter((x) => x.usable && x.truth >= 100)) {
      expect(isRecommendable(evalCar(r, "sesudah", SAT_GUARD))).toBe(false);
    }
  });

  it("ambang tidak berasal dari seed uji: seluruh gerbong ≥100% di seed kalibrasi terkunci", () => {
    const calib = rows("raw_calib.json");
    expect(Math.max(...calib.map((r) => r.seed))).toBeLessThanOrEqual(999);
    for (const r of calib.filter((x) => x.usable && x.truth >= 100)) {
      expect(evalCar(r, "sesudah", SAT_GUARD).locked).toBe(true);
    }
  });
});
