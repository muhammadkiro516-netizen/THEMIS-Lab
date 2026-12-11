import { afterEach, describe, expect, it } from "vitest";
import { HELD_TEXT, WAITING_TEXT, approvalState, approvedAdvice, approvedBest } from "@/engine/approval";
import { setAccessBlocked } from "@/engine/access";
import { bestCar, cueFor, signTarget } from "@/engine/platformCue";
import { analyzeFleet } from "@/engine/redistribution";
import { buildRecommendation } from "@/engine/recommendation";
import { advicePlan, createFleet } from "@/engine/fleet";
import { SCENARIOS } from "@/engine/scenarios";
import { buildCars } from "@/engine/simulation";

const ratios = SCENARIOS.imbalanced.cars;
const cues = ratios.map((r, i) => cueFor(r, 0.92, { carId: i + 1 }));

afterEach(() => setAccessBlocked([]));

describe("persetujuan petugas peron", () => {
  const rec = { decision: "setuju" as const, stop: 4, at: 0 };

  it("sebelum disetujui: tidak ada sorotan 'paling lega' dan papan menulis 'Menunggu konfirmasi petugas'", () => {
    const st = approvalState(undefined, 4, "RUNNING");
    expect(st).toBe("menunggu");
    expect(bestCar(cues)).not.toBeNull(); // ada saran yang bisa diberikan…
    expect(approvedBest(cues, st)).toBeNull(); // …tetapi tidak tampil
    const pos = cues.findIndex((_, i) => signTarget(cues, i + 1) != null) + 1;
    expect(pos).toBeGreaterThan(0);
    const text = approvedAdvice(cues, pos, st);
    expect(text).toContain(WAITING_TEXT);
    expect(text).not.toMatch(/geser/);
  });

  it("setelah disetujui: saran tampil; ditahan: teks tahan", () => {
    const pos = cues.findIndex((_, i) => signTarget(cues, i + 1) != null) + 1;
    expect(approvalState(rec, 4, "RUNNING")).toBe("disetujui");
    expect(approvedBest(cues, "disetujui")).toBe(bestCar(cues));
    expect(approvedAdvice(cues, pos, "disetujui")).toMatch(/geser/);
    expect(approvedAdvice(cues, pos, "ditahan")).toBe(HELD_TEXT);
  });

  it("kedaluwarsa otomatis di zona diam dan setelah kereta berangkat ke stasiun lain", () => {
    expect(approvalState(rec, 4, "APPROACH")).toBe("menunggu");
    expect(approvalState(rec, 4, "DWELL")).toBe("menunggu");
    expect(approvalState(rec, 5, "DEPARTING")).toBe("menunggu");
    expect(approvalState(rec, 5, "RUNNING")).toBe("menunggu");
  });
});

describe("akses penuh per posisi gerbong", () => {
  it("posisi akses penuh tidak pernah jadi tujuan: layar peron, papan, dasbor, kartu operator", () => {
    const best = bestCar(cues)!;
    setAccessBlocked([best]);
    expect(bestCar(cues)).not.toBe(best);
    for (let p = 1; p <= 10; p++) expect(signTarget(cues, p)).not.toBe(best);

    // Semua posisi diblokir satu per satu: tidak pernah muncul sebagai tujuan di mana pun.
    for (const scen of Object.values(SCENARIOS)) {
      const cars = buildCars(scen.cars);
      for (let car = 1; car <= 10; car++) {
        setAccessBlocked([car]);
        const r = analyzeFleet(cars);
        if (r) expect(r.toCarId).not.toBe(car);
        for (const rec of buildRecommendation(cars)?.recommendations ?? []) expect(rec.toCarId).not.toBe(car);
        const c = scen.cars.map((x, i) => cueFor(x, 0.92, { carId: i + 1 }));
        expect(bestCar(c)).not.toBe(car);
        for (let p = 1; p <= 10; p++) expect(signTarget(c, p)).not.toBe(car);
      }
    }
    const fleet = createFleet();
    for (const t of fleet.trains) {
      for (let car = 1; car <= 10; car++) {
        setAccessBlocked([car]);
        expect(advicePlan(t)?.toCar).not.toBe(car);
      }
    }
  });

  it("dibuka lagi → posisi itu boleh jadi tujuan kembali", () => {
    const best = bestCar(cues)!;
    setAccessBlocked([best]);
    setAccessBlocked([]);
    expect(bestCar(cues)).toBe(best);
  });
});
