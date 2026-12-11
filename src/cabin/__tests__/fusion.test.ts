import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fusionTrips, loadReading } from "@/cabin/fusion";
import { evalCar, isRecommendable } from "@/cabin/genEval";
import { SAT_GUARD } from "@/cabin/vision";
import { FUSION_SIGMA, FUSION_THRESHOLD } from "@/lib/constants";
import type { GenRow } from "@/cabin/generalization";

const row = (seed: number, truth: number, measured: number): GenRow =>
  ({ seed, truth, measured, usable: true, saturated: false, confidence: 0.9, err: 0, abs: 0, satOk: false }) as unknown as GenRow;

describe("fusi sensor beban (simulasi)", () => {
  it("beban = kebenaran × (1 + derau normal σ = 0,10), deterministik per seed", () => {
    expect(loadReading(42, 100)).toBe(loadReading(42, 100));
    const xs = Array.from({ length: 4000 }, (_, i) => loadReading(i, 100) / 100 - 1);
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
    expect(Math.abs(mean)).toBeLessThan(0.01);
    expect(sd).toBeGreaterThan(FUSION_SIGMA * 0.93);
    expect(sd).toBeLessThan(FUSION_SIGMA * 1.07);
  });

  it("aturan: beban ≥ ambang → minimal Padat dan tidak pernah disarankan; di bawah ambang tidak berubah", () => {
    let caught = 0;
    let free = 0;
    for (let seed = 0; seed < 400; seed++) {
      const r = row(seed, 110, 30); // kamera meremehkan: terbaca 30% (Lega)
      const load = loadReading(seed, 110);
      const c = evalCar(r, "sesudah", SAT_GUARD, FUSION_THRESHOLD);
      if (fusionTrips(load, FUSION_THRESHOLD)) {
        caught++;
        expect(c.fused).toBe(true);
        expect(c.level).toBe(3);
        expect(c.measured).toBeGreaterThanOrEqual(75);
        expect(isRecommendable(c)).toBe(false);
      } else {
        free++;
        expect(c.fused).toBe(false);
        expect(c.level).toBe(evalCar(r, "sesudah", SAT_GUARD).level);
      }
    }
    expect(caught).toBeGreaterThan(0);
    expect(free).toBeGreaterThan(0);
    // tanpa fusi tidak ada yang dikunci fusi
    expect(evalCar(row(1, 110, 30), "sesudah", SAT_GUARD).fused).toBe(false);
  });

  it("ambang di konstanta = pilihan sapuan seed kalibrasi (mulai 75%)", () => {
    const f = JSON.parse(readFileSync(resolve(__dirname, "../../../docs/generalization/fusion.json"), "utf8"));
    expect(f.threshold).toBe(FUSION_THRESHOLD);
    expect(f.sweep[0].threshold).toBe(75);
    expect(Math.min(...f.sweep.map((s: { threshold: number }) => s.threshold))).toBe(75);
  });
});
