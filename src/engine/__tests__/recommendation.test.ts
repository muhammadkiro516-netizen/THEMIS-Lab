import { describe, expect, it } from "vitest";
import { buildRecommendation } from "@/engine/recommendation";
import { analyzeFleet } from "@/engine/redistribution";
import { buildCars } from "@/engine/simulation";
import { SCENARIOS } from "@/engine/scenarios";

describe("rekomendasi", () => {
  for (const name of ["peak_hour", "imbalanced", "emergency"] as const) {
    it(`skor peringkat menurun monoton (${name})`, () => {
      const cars = buildCars(SCENARIOS[name].cars);
      const reco = buildRecommendation(cars);
      if (!reco) return;
      const scores = reco.recommendations.map((r) => r.score);
      for (let i = 1; i < scores.length; i++) expect(scores[i]).toBeLessThanOrEqual(scores[i - 1]);
      const r = analyzeFleet(cars);
      if (r) {
        // pilihan terbaik di panel = engine redistribusi = peringkat 1
        expect(reco.recommendations[0].toCarId).toBe(r.toCarId);
        expect(r.confidence).toBeGreaterThanOrEqual(scores[0] - 1e-9);
      }
    });
  }
});
