import { describe, expect, it } from "vitest";
import { CabinPreviewSim, isDoorX, occupancyToCount } from "@/cabin/previewSim";
import { CAPACITY, HALF_L, HALF_W } from "@/cabin/layout";
import type { JourneyPhase } from "@/engine/journey";

const inside = (x: number, z: number) => Math.abs(x) < HALF_L && Math.abs(z) < HALF_W;

/** Jalankan sim; catat setiap titik saat penumpang melewati dinding samping kabin. */
function run(sim: CabinPreviewSim, ratio: number, phase: JourneyPhase, seconds: number, dt = 1 / 15) {
  const crossings: { x: number; z: number; dir: "in" | "out" }[] = [];
  for (let t = 0; t < seconds; t += dt) {
    const before = new Map(sim.crowd.agents.map((a) => [a.id, { x: a.x, z: a.z }]));
    sim.step(dt, ratio, phase);
    for (const a of sim.crowd.agents) {
      const b = before.get(a.id);
      if (!b) continue;
      const was = inside(b.x, b.z);
      const now = inside(a.x, a.z);
      if (was !== now) crossings.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, dir: now ? "in" : "out" });
    }
  }
  return crossings;
}

describe("pratinjau kamera dasbor", () => {
  it("jumlah penumpang mengikuti okupansi × kapasitas (±1 orang)", () => {
    for (const r of [0.1, 0.35, 0.6, 0.85, 1.0]) {
      const sim = new CabinPreviewSim(r);
      run(sim, r, "RUNNING", 4);
      expect(Math.abs(sim.inside() - r * CAPACITY)).toBeLessThanOrEqual(1);
    }
    // Okupansi berubah saat pintu terbuka → pratinjau menyusul (±1)
    const sim = new CabinPreviewSim(0.3);
    run(sim, 0.75, "DWELL", 40);
    expect(Math.abs(sim.inside() - 0.75 * CAPACITY)).toBeLessThanOrEqual(1);
    run(sim, 0.4, "DWELL", 40);
    expect(Math.abs(sim.inside() - 0.4 * CAPACITY)).toBeLessThanOrEqual(1);
    expect(occupancyToCount(0.5)).toBe(100);
  });

  it("penumpang hanya masuk/keluar lewat posisi pintu", () => {
    const sim = new CabinPreviewSim(0.2);
    const c1 = run(sim, 0.9, "DWELL", 40);
    const c2 = run(sim, 0.25, "DWELL", 40);
    const all = [...c1, ...c2];
    expect(all.filter((c) => c.dir === "in").length).toBeGreaterThan(100);
    expect(all.filter((c) => c.dir === "out").length).toBeGreaterThan(100);
    for (const c of all) {
      // lewat dinding samping (bukan ujung gerbong) dan tepat di bukaan pintu
      expect(Math.abs(c.x)).toBeLessThan(HALF_L);
      expect(isDoorX(c.x)).toBe(true);
    }
  });

  it("di luar DWELL, perubahan kecil tidak memunculkan naik/turun", () => {
    const sim = new CabinPreviewSim(0.5);
    const n0 = sim.inside();
    const c = run(sim, 0.52, "RUNNING", 10);
    expect(c.length).toBe(0);
    expect(sim.inside()).toBe(n0);
  });

  it("saran aktif: penumpang bergeser ke sambungan tanpa mengubah jumlah", () => {
    const sim = new CabinPreviewSim(0.8);
    const n0 = sim.inside();
    expect(sim.leanToward(1, "a")).toBeGreaterThan(0);
    expect(sim.leanToward(1, "a")).toBe(0); // sekali per saran
    const c = run(sim, 0.8, "RUNNING", 6);
    expect(c.length).toBe(0);
    expect(sim.inside()).toBe(n0);
  });
});
