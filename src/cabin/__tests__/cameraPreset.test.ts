import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as L from "@/cabin/layout";
import { GX, GZ, CELL, THETA_MAX, floorToLens, getCalib, lensDir } from "@/cabin/vision";

afterEach(() => L.setCameraPreset("themis4"));

describe("preset kamera", () => {
  it("bawaan = Desain THEMIS · 4 fisheye menghadap ke bawah (rumus lensa lama tidak berubah)", () => {
    expect(L.CAM_PRESET).toBe("themis4");
    expect(L.CAMERAS).toHaveLength(4);
    for (const c of L.CAMERAS) {
      expect(c.F).toEqual([0, -1, 0]);
      expect(c.thetaMax).toBe(THETA_MAX);
    }
    // rumus lama: (sinθ cosφ, −cosθ, sinθ sinφ)
    for (const [u, v] of [[0.3, -0.2], [0.7, 0.1], [-0.5, 0.6]]) {
      const th = Math.hypot(u, v) * THETA_MAX;
      const ph = Math.atan2(v, u);
      const d = lensDir(u, v, L.CAMERAS[0])!;
      expect(d[0]).toBeCloseTo(Math.sin(th) * Math.cos(ph), 12);
      expect(d[1]).toBeCloseTo(-Math.cos(th), 12);
      expect(d[2]).toBeCloseTo(Math.sin(th) * Math.sin(ph), 12);
    }
  });

  it("Armada CLI-125 · 2 CCTV: 2 kamera di ujung gerbong, lensa 110°, menghadap ke tengah, tiap kamera separuh gerbong", () => {
    L.setCameraPreset("cli125_2");
    expect(L.CAMERAS).toHaveLength(2);
    const [a, b] = L.CAMERAS;
    expect(a.position[0]).toBeLessThan(-L.HALF_L + 0.5);
    expect(b.position[0]).toBeGreaterThan(L.HALF_L - 0.5);
    expect((a.thetaMax * 2 * 180) / Math.PI).toBeCloseTo(110, 6);
    expect(a.F[0]).toBeGreaterThan(0); // menghadap +x (ke tengah)
    expect(b.F[0]).toBeLessThan(0);
    expect(a.zone.x0).toBeCloseTo(-L.HALF_L);
    expect(a.zone.x1).toBeCloseTo(0);
    expect(b.zone.x1).toBeCloseTo(L.HALF_L);
  });

  it("2 CCTV: proyeksi lantai ↔ lensa bolak-balik konsisten, dan seluruh lantai berdiri terlihat (gerbong kosong)", () => {
    L.setCameraPreset("cli125_2");
    for (const cam of L.CAMERAS) {
      for (const [x, z] of [[cam.zone.cx, 0.3], [cam.zone.x0 + 1, -0.4], [cam.zone.x1 - 1, 0.5]]) {
        const [u, v] = floorToLens(cam, x, z);
        expect(Math.hypot(u, v)).toBeLessThanOrEqual(1);
        const d = lensDir(u, v, cam)!;
        const t = cam.position[1] / -d[1];
        expect(cam.position[0] + d[0] * t).toBeCloseTo(x, 6);
        expect(cam.position[2] + d[2] * t).toBeCloseTo(z, 6);
      }
    }
    const calib = getCalib();
    expect(calib).toHaveLength(2);
    const seen = new Set<number>();
    for (const c of calib) for (let i = 0; i < c.cell.length; i++) if (c.cell[i] >= 0) seen.add(c.cell[i]);
    let total = 0;
    let vis = 0;
    for (let gz = 0; gz < GZ; gz++)
      for (let gx = 0; gx < GX; gx++) {
        if (!L.isStandingFloor(-L.HALF_L + (gx + 0.5) * CELL, -L.HALF_W + (gz + 0.5) * CELL)) continue;
        total++;
        if (seen.has(gz * GX + gx)) vis++;
      }
    expect(vis / total).toBeGreaterThan(0.95);
    // kembali ke bawaan → tabel lensa ikut kembali ke 4 kamera
    L.setCameraPreset("themis4");
    expect(getCalib()).toHaveLength(4);
  });

  it("uji generalisasi 2 CCTV memakai seed uji yang sama dengan 4 fisheye", () => {
    const rd = (f: string) => JSON.parse(readFileSync(resolve(__dirname, "../../../docs/generalization", f), "utf8")).rows as { seed: number; raw?: { camCoverage: number[] } }[];
    const a = rd("raw_test.json").map((r) => r.seed).sort((x, y) => x - y);
    const b = rd("raw_test_cli125_2.json");
    expect(b.map((r) => r.seed).sort((x, y) => x - y)).toEqual(a);
    expect(b.every((r) => r.raw?.camCoverage.length === 2)).toBe(true);
  });
});
