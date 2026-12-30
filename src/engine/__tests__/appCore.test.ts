import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it } from "vitest";

/* the rider app's own files, loaded as the browser loads them */
type Sc = { n: number; reports: number[]; ans: [number, number][]; seed: number; next?: number };
type App = {
  think: (sc: Sc) => { n: number; sure: boolean };
  advise: (sc: Sc, you: number, o?: { needs?: string[]; ticket?: number }) => { kind: string; to: number };
  buzzOf: (a: { kind: string; to: number }, you: number) => number[];
  BUZZ: Record<string, number[]>;
  CARE: string[];
};
const load = (): App => {
  const store: Record<string, string> = {};
  const ctx = createContext({
    console, Math, Date, JSON,
    localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = String(v); }, removeItem: (k: string) => { delete store[k]; } },
    navigator: { language: "en" }, document: { documentElement: {} }, addEventListener() {}, location: { search: "", hash: "" },
  });
  for (const f of ["engine.js", "rata.js", "jadwal.js", "feed.js", "peta.js", "fakta.js", "posisi.js", "core.js"]) runInContext(readFileSync(`public/app/${f}`, "utf8"), ctx, { filename: f });
  return runInContext("({ think, advise, buzzOf, BUZZ, CARE })", ctx) as App;
};
const A = load();
const sc = (reports: number[]): Sc => ({ n: 10, reports, ans: [[3, 70]], seed: 5 });

describe("aplikasi penumpang: panjang kereta, getar, kebutuhan", () => {
  it("satu laporan panjang kereta tidak pernah membuat yakin; dua laporan yang sama membuat yakin", () => {
    for (const n of [8, 10, 12]) {
      expect(A.think(sc([n])).sure).toBe(false);
      expect(A.think(sc([n, n])).sure).toBe(true);
      expect(A.think(sc([n, n, n])).sure).toBe(true);
    }
    expect(A.think(sc([8, 12, 10])).sure).toBe(false);
    for (const you of [0, 1, 2, 3, 4, 5]) expect(A.advise(sc([12]), you).kind).toBe("unsure");
  });
  it("getar 'Belum yakin' sama dengan sarannya: tetap = 1 panjang, pindah = 2 panjang", () => {
    expect(A.buzzOf({ kind: "unsure", to: 2 }, 2)).toEqual(A.BUZZ.stay);
    expect(A.buzzOf({ kind: "unsure", to: 3 }, 1)).toEqual(A.BUZZ.go);
    expect(A.buzzOf({ kind: "paused", to: 1 }, 1)).toEqual(A.BUZZ.paused);
    expect(A.buzzOf({ kind: "go", to: 4 }, 1)).toEqual(A.BUZZ.go);
  });
  it("'Sulit di keramaian atau berdiri lama' diperlakukan seperti kebutuhan khusus lain", () => {
    expect(A.CARE).toContain("crowd");
    for (const you of [0, 1, 2, 3, 4, 5]) for (const t of [0.05, 0.5, 0.95]) {
      const a = A.advise(sc([10, 10, 10]), you, { needs: ["crowd"], ticket: t }), b = A.advise(sc([10, 10, 10]), you, { needs: ["slow"], ticket: t });
      expect(a).toEqual(b);
    }
  });
});
