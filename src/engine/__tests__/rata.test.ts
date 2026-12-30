import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CEIL, plan, STOP } from "@/engine/merata";
import hasil from "@/lib/perjalanan.json";

const js = new Function(`${readFileSync("public/app/rata.js", "utf8")}; return RATA`)() as { plan: (l: number[], o?: { shut: number[] }) => unknown };
let a = 7;
const u = () => ((a = (a * 48271) % 2147483647) / 2147483647);

describe("meratakan isi di dalam kereta", () => {
  it("aturan website dan aplikasi sama, dan tidak pernah memperburuk", () => {
    for (let i = 0; i < 20000; i++) {
      const n = [8, 10, 12][i % 3];
      const base = 20 + u() * 110;
      const load = Array.from({ length: n }, () => Math.round(Math.max(0, base + (u() - 0.5) * 90)));
      const shut = u() < 0.3 ? [Math.floor(u() * (n - 1))] : [];
      const p = plan(load, shut);
      expect(js.plan(load, { shut })).toEqual(p);
      expect(p.after.reduce((x, y) => x + y, 0)).toBeCloseTo(load.reduce((x, y) => x + y, 0), 6);
      expect(Math.max(...p.after)).toBeLessThanOrEqual(p.max + 1e-9);
      if (p.max > STOP) expect(p.moves).toHaveLength(0);
      for (const m of p.moves) {
        expect(Math.abs(m.from - m.to)).toBe(1);
        expect(p.q[Math.min(m.from, m.to)]).not.toBe(0);
        expect(shut).not.toContain(Math.min(m.from, m.to));
        expect(load[m.to] + m.n / 2).toBeLessThanOrEqual(CEIL);
      }
    }
  });
  it("semua penuh berarti tidak ada ajakan pindah", () => {
    const p = plan([125, 130, 138, 142, 135, 131, 128, 134, 130, 122]);
    expect(p.moves).toHaveLength(0);
    expect(p.level).toBe(3);
  });
  it("satu perjalanan penuh: makin banyak yang ikut, makin merata", () => {
    const c = hasil.cara;
    expect(c.themis1.terpenuh).toBeGreaterThan(c.themis3.terpenuh);
    expect(c.themis3.terpenuh).toBeGreaterThan(c.themis6.terpenuh);
    expect(c.themis6.terpenuh).toBeGreaterThan(c.themis9.terpenuh);
    expect(c.kejar9.terpenuh).toBeGreaterThan(c.tanpa.terpenuh);
  });
});
