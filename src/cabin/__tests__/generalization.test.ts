import { describe, expect, it } from "vitest";
import { makeScenario, makeScenarios, placeScenario, makeRow, summarize, byFactor, TEST_SEED0 } from "@/cabin/generalization";
import { CALIBRATION } from "@/cabin/vision";

describe("uji generalisasi", () => {
  it("seed uji terpisah dari seed kalibrasi (mulai 10000)", () => {
    const scs = makeScenarios(200);
    expect(scs[0].seed).toBe(TEST_SEED0);
    expect(Math.min(...scs.map((s) => s.seed))).toBeGreaterThanOrEqual(10000);
    expect(CALIBRATION.length).toBeGreaterThan(0);
  });
  it("faktor dalam rentang spesifikasi dan deterministik", () => {
    for (const s of makeScenarios(200)) {
      expect(s.camHeight).toBeGreaterThanOrEqual(2.1);
      expect(s.camHeight).toBeLessThanOrEqual(2.5);
      expect(Math.abs(s.tilt)).toBeLessThanOrEqual(5);
      expect(s.luggage).toBeGreaterThanOrEqual(0);
      expect(s.luggage).toBeLessThanOrEqual(0.4);
      expect(s.passengers).toBeGreaterThanOrEqual(0);
      expect(s.passengers).toBeLessThanOrEqual(240);
    }
    expect(makeScenario(10042)).toEqual(makeScenario(10042));
  });
  it("penempatan tidak melebihi jumlah diminta; 'lebih banyak berdiri' memakai ≤ separuh kursi", () => {
    for (const s of makeScenarios(60)) {
      const p = placeScenario(s);
      expect(p.count).toBeLessThanOrEqual(Math.max(s.passengers, 0));
      if (s.layout === "lebih-berdiri") {
        const seated = p.agents.filter((a) => a.seat >= 0).length;
        expect(seated).toBeLessThanOrEqual(28);
      }
    }
  });
  it("ringkasan: kebenaran = penumpang/200×100, jenuh benar tidak masuk MAE", () => {
    const sc = makeScenario(10001);
    const a = makeRow(sc, 100, 0.6, 0.9, false); // 50% → 60%
    const b = makeRow(sc, 180, 0.8, 0.9, true); // 90% jenuh → benar
    const c = makeRow(sc, 40, 0, 0.3, false); // tidak pasti
    expect(a.truth).toBe(50);
    expect(a.err).toBe(10);
    expect(b.satOk).toBe(true);
    const s = summarize([a, b, c]);
    expect(s.mae).toBe(10);
    expect(s.unsure).toBe(1);
    expect(s.satAcc).toBe(1);
    expect(byFactor([a, b, c]).every((f) => f.n >= 1)).toBe(true);
  });
});
