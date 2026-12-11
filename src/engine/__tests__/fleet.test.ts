import { describe, expect, it } from "vitest";
import {
  createFleet,
  stepFleet,
  queue,
  dismissCard,
  MAX_VISIBLE,
  MAX_NEW_PER_MIN,
  FLEET_SIZE,
  type FleetState,
} from "@/engine/fleet";
import { STATIONS } from "@/engine/stations";
import { isQuiet } from "@/engine/journey";

function run(s: FleetState, seconds: number, dt = 1, each?: (s: FleetState) => void): FleetState {
  for (let t = 0; t < seconds; t += dt) {
    s = stepFleet(s, dt);
    each?.(s);
  }
  return s;
}

describe("armada Ruang Kendali", () => {
  it("24 rangkaian dengan nomor KA unik", () => {
    const f = createFleet();
    expect(f.trains).toHaveLength(FLEET_SIZE);
    expect(new Set(f.trains.map((t) => t.tripNo)).size).toBe(FLEET_SIZE);
    expect(new Set(f.trains.map((t) => t.id)).size).toBe(FLEET_SIZE);
  });

  it("nomor KA berganti di stasiun akhir, snapshot direset, kalibrasi tercatat saat kosong", () => {
    let f = createFleet();
    const last = STATIONS.length - 1;
    const watch = f.trains.find((t) => t.j.direction === 1 && t.j.toIndex >= last - 2)!;
    const oldTrip = watch.tripNo;
    let sawReset = false;
    f = run(f, 1500, 1, (s) => {
      const t = s.trains.find((x) => x.id === watch.id)!;
      if (t.j.phase === "DWELL" && t.j.toIndex === last) {
        expect(t.ratios.every((r) => r < 0.05)).toBe(true);
        sawReset = true;
      }
    });
    const t = f.trains.find((x) => x.id === watch.id)!;
    expect(sawReset).toBe(true);
    expect(t.tripNo).not.toBe(oldTrip);
    const cal = f.log.filter((l) => l.kind === "calibration" && l.text.startsWith(watch.id));
    expect(cal.length).toBeGreaterThan(0);
    // kalibrasi hanya tercatat di stasiun akhir (saat kosong)
    for (const l of f.log.filter((x) => x.kind === "calibration")) {
      expect(l.text).toMatch(/(Bogor|Jakarta Kota)/);
    }
  });

  it("antrean tidak pernah > 5 terlihat dan pembatas 6 kartu baru per menit", () => {
    let f = createFleet();
    f = run(f, 3600, 1, (s) => {
      expect(queue(s).visible.length).toBeLessThanOrEqual(MAX_VISIBLE);
      const lastMin = s.cards.filter((c) => s.clock - c.createdAt < 60).length;
      expect(lastMin).toBeLessThanOrEqual(MAX_NEW_PER_MIN);
    });
    expect(f.cards.length).toBeGreaterThan(0);
  });

  it("kartu kedaluwarsa saat kereta masuk zona diam", () => {
    let f = createFleet();
    f = run(f, 1800, 1, (s) => {
      for (const c of s.cards) {
        if (c.status !== "open") continue;
        const t = s.trains.find((x) => x.id === c.trainsetId)!;
        expect(isQuiet(t.j)).toBe(false);
      }
    });
    expect(f.cards.some((c) => c.status === "expired")).toBe(true);
  });

  it("kereta yang diabaikan tidak muncul lagi dalam 3 stasiun", () => {
    let f = createFleet();
    let card = null as null | { id: string; trainsetId: string };
    for (let i = 0; i < 3600 && !card; i++) {
      f = stepFleet(f, 1);
      const open = queue(f).visible[0];
      if (open) card = open;
    }
    expect(card).not.toBeNull();
    f = dismissCard(f, card!.id, "petugas sedang menangani");
    const stopsAt = f.trains.find((t) => t.id === card!.trainsetId)!.j.stops;
    f = run(f, 1200, 1, (s) => {
      const t = s.trains.find((x) => x.id === card!.trainsetId)!;
      if (t.j.stops - stopsAt < 3) {
        expect(s.cards.some((c) => c.trainsetId === t.id && c.status === "open")).toBe(false);
      }
    });
    expect(f.log.some((l) => l.kind === "decision" && l.text.includes("petugas sedang menangani"))).toBe(true);
  });
});
