import { describe, expect, it } from "vitest";
import { platformScript } from "@/engine/announcement";

describe("naskah pengumuman peron", () => {
  it("2 gerbong lega", () => {
    const s = platformScript("Bogor", 2, [9, 8]);
    expect(s.id).toBe("Kereta tujuan Bogor tiba sekitar 2 menit lagi. Gerbong 9 dan 8 masih lega. Silakan bergeser selagi menunggu.");
    expect(s.en).toBe("The train to Bogor arrives in about 2 minutes. Cars 9 and 8 still have space. Please move along the platform while you wait.");
  });
  it("1 gerbong lega", () => {
    const s = platformScript("Bogor", 1, [7]);
    expect(s.id).toContain("Gerbong 7 masih lega.");
    expect(s.en).toContain("about 1 minute.");
    expect(s.en).toContain("Car 7 still has space.");
  });
  it("0 gerbong lega", () => {
    const s = platformScript("Jakarta Kota", 3, []);
    expect(s.id).toContain("Belum ada gerbong yang lega");
    expect(s.id).not.toMatch(/Silakan bergeser/);
  });
});
