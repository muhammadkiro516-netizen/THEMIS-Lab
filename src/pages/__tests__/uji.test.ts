import { describe, expect, it } from "vitest";
import { makeSession, median, toCsv } from "@/pages/Uji";

describe("uji 2D/3D", () => {
  it("20 soal: 10 2D + 10 3D, satu gerbong terlega unik (selisih ≥ 8 poin)", () => {
    const { practice, test } = makeSession(42);
    expect(practice.map((q) => q.mode)).toEqual(["2D", "3D"]);
    expect(test).toHaveLength(20);
    expect(test.filter((q) => q.mode === "2D")).toHaveLength(10);
    for (const q of [...practice, ...test]) {
      const sorted = [...q.ratios].sort((a, b) => a - b);
      expect(q.ratios[q.answer - 1]).toBe(sorted[0]);
      expect(sorted[1] - sorted[0]).toBeGreaterThanOrEqual(0.08 - 1e-9);
    }
  });
  it("CSV memakai kolom yang disepakati", () => {
    const csv = toCsv([{ sesi: "S1", inisial: "RA", urutan: 1, mode: "2D", soal: "50|20", jawaban: 2, benar: true, waktu_ms: 900, timestamp: "t" }]);
    expect(csv.split("\n")[0]).toBe("sesi,inisial,urutan,mode,soal,jawaban,benar,waktu_ms,timestamp");
    expect(csv.split("\n")[1]).toBe("S1,RA,1,2D,50|20,2,1,900,t");
  });
  it("median", () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });
});
