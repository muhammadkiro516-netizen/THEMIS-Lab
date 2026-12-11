import { describe, expect, it } from "vitest";
import { LOCKED_TEXT, bestCar, cueFor, signAdvice, signTarget } from "@/engine/platformCue";

const cues = (ratios: number[]) => ratios.map((r, i) => cueFor(r, 0.9, { carId: i + 1 }));

describe("platformCue", () => {
  it("empat penanda konsisten dengan level", () => {
    const c = cueFor(0.55, 0.9, { carId: 3 });
    expect(c).toMatchObject({ level: 2, label: "SEDANG", segments: 2, icons: 2, percent: 55 });
    expect(cueFor(0.39, 0.9, { carId: 1 }).label).toBe("LEGA");
    expect(cueFor(0.7, 0.9, { carId: 1 }).label).toBe("PADAT");
  });
  it("keyakinan < 0,5 → tidak pasti", () => {
    const c = cueFor(0.3, 0.4, { carId: 2 });
    expect(c).toMatchObject({ level: null, label: "TIDAK PASTI", segments: 0, icons: 0, percent: null });
  });
  it("angka skenario (tanpa piksel) tidak pernah dikunci karena besarnya", () => {
    for (const r of [0.41, 0.55, 0.7, 0.97, 1.2]) expect(cueFor(r, 0.9, { carId: 2 }).locked).toBe(false);
    expect(cueFor(0.97, 0.9, { carId: 2 })).toMatchObject({ level: 3, label: "PADAT", percent: 97 });
  });
  it("dikunci pipeline kamera (jenuh / pengaman) → Tidak pasti, tanpa angka, tidak direkomendasikan", () => {
    const c = cueFor(0.76, 0.9, { carId: 2, saturated: true });
    expect(c).toMatchObject({ level: null, label: "TIDAK PASTI", locked: true, percent: null, segments: 0, icons: 0 });
    expect(LOCKED_TEXT).toBe("Tidak pasti · tidak disarankan");
    expect(bestCar([c])).toBeNull();
  });
  it("papan di gerbong terkunci tetap boleh menunjuk gerbong Lega terdekat", () => {
    const cs = [cueFor(0.3, 0.9, { carId: 1 }), cueFor(0.9, 0.9, { carId: 2, saturated: true }), cueFor(0.9, 0.9, { carId: 3 })];
    expect(signTarget(cs, 2)).toBe(1);
    const far = [0.9, 0.9, 0.9, 0.9].map((r, i) => cueFor(r, 0.9, { carId: i + 1, saturated: i === 1 }));
    expect(signAdvice(far, 2)).toMatch(/tidak disarankan: lantai tertutup/);
  });
  it("bestCar = keterisian terendah yang pasti", () => {
    const cs = cues([0.9, 0.2, 0.5]);
    cs.push(cueFor(0.05, 0.2, { carId: 4 }));
    expect(bestCar(cs)).toBe(2);
  });
  it("signAdvice: lega → tunggu", () => {
    expect(signAdvice(cues([0.2, 0.9]), 1)).toBe("Tunggu di sini.");
  });
  it("signAdvice: geser maks 2 gerbong, arah depan = menuju gerbong 1", () => {
    const cs = cues([0.3, 0.9, 0.9, 0.9, 0.9, 0.35]);
    expect(signAdvice(cs, 3)).toBe("Gerbong 1 lebih lega, geser 2 gerbong ke arah depan.");
    expect(signAdvice(cs, 5)).toBe("Gerbong 6 lebih lega, geser 1 gerbong ke arah belakang.");
  });
  it("signAdvice: tidak menyuruh berjalan > 2 gerbong", () => {
    const cs = cues([0.2, 0.9, 0.9, 0.9, 0.9]);
    expect(signAdvice(cs, 4)).toMatch(/^Semua gerbong dekat sini padat/);
  });
});
