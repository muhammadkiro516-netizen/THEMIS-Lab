import { describe, expect, it } from "vitest";
import { average } from "@/three/peron/compare";
import { BANDING } from "@/three/peron/banding";

describe("angka perbandingan di situs", () => {
  it.each([3, 6, 9] as const)("sama dengan 2.000 kereta simulasi, %i dari 10 ikut", (k) => {
    const r = average(10, k / 10);
    expect([Math.round(r.none), Math.round(r.chase), Math.round(r.share)]).toEqual([BANDING[k].none, BANDING[k].chase, BANDING[k].share]);
    expect(r.worse.share).toBe(0);
  });
});
