import { describe, expect, it } from "vitest";
import { generateAnnouncement } from "@/engine/announcement";
import { LOCKED_NOTE, LOCKED_TEXT, cueFor } from "@/engine/platformCue";
import { spokenSummary } from "@/pages/Peron";
import { analyze } from "@/engine/redistribution";
import { LOCK_DENSITY } from "@/lib/constants";
import type { DensityIndicator } from "@/types";

const ind = (r: number): DensityIndicator => (r >= 0.7 ? "RED" : r >= 0.4 ? "YELLOW" : "GREEN");

describe("tampilan gerbong terkunci", () => {
  it("cue terkunci tidak membawa angka; teks status sesuai permintaan", () => {
    const c = cueFor(0.97, 0.92, { carId: 3 });
    expect(c.locked).toBe(true);
    expect(c.percent).toBeNull();
    expect(LOCKED_TEXT).toBe("Tidak pasti · tidak disarankan");
    expect(LOCKED_NOTE).toBe("lantai tertutup, kamera tidak bisa memastikan");
  });

  it("saran dasbor tidak pernah menuju gerbong ≥ ambang kunci", () => {
    const ratios = [0.97, 0.94, 0.9, 0.48, 0.42, 0.35, 0.28, 0.2, 0.12, 0.05];
    const r = analyze(ratios.map((v, i) => ({ carId: i + 1, occupancyRatio: v, densityIndicator: ind(v) })));
    expect(r).not.toBeNull();
    expect(ratios[r!.toCarId - 1]).toBeLessThan(LOCK_DENSITY);
    // semua terkunci → tidak ada saran
    const all = [0.9, 0.86, 0.97, 0.93, 0.82, 0.74, 0.68, 0.62, 0.58, 0.57];
    expect(analyze(all.map((v, i) => ({ carId: i + 1, occupancyRatio: v, densityIndicator: ind(v) })))).toBeNull();
  });

  it("pengumuman tidak menyebut gerbong asal yang terkunci 'padat'", () => {
    const a = generateAnnouncement({
      action: "GLOBAL_REDISTRIBUTION",
      fromCarId: 1,
      toCarId: 6,
      fromOccupancy: 0.97,
      toOccupancy: 0.35,
      occupancyDiff: 0.62,
      confidence: 0.4,
      reason: "",
    });
    expect(a?.textId).not.toMatch(/padat/);
    expect(a?.textId).toContain("gerbong 6");
  });

  it("ringkasan suara peron menyebut gerbong terkunci sebagai tidak disarankan", () => {
    const cues = [0.97, 0.3].map((v, i) => cueFor(v, 0.92, { carId: i + 1 }));
    const t = spokenSummary("Bogor", 3, cues);
    expect(t).toContain("tidak disarankan");
    expect(t).not.toMatch(/\d+ persen/);
  });
});
