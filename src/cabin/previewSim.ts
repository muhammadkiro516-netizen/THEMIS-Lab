import { Crowd, nearestDoor } from "@/cabin/crowd";
import { CABIN, CAPACITY, HALF_L, HALF_W, MAX_PASSENGERS, STANDING_SLOTS, hash } from "@/cabin/layout";
import type { JourneyPhase } from "@/engine/journey";

/**
 * Simulasi penumpang untuk pratinjau kamera kecil di dasbor. VISUAL SAJA:
 * memakai model kerumunan yang sama dengan Lab Kamera (masuk/keluar lewat pintu,
 * pindah lewat sambungan), tetapi tidak mengubah angka apa pun di dasbor.
 *
 * Jumlah penumpang mengikuti okupansi dasbor × kapasitas. Naik/turun terjadi saat
 * pintu terbuka (DWELL). Di luar DWELL, pratinjau hanya menyusul bila selisihnya
 * besar (mis. skenario diganti), supaya angka di layar tidak tertinggal jauh.
 */
export const PREVIEW_SYNC_GAP = 6;

export function occupancyToCount(ratio: number): number {
  return Math.max(0, Math.min(MAX_PASSENGERS, Math.round(Math.max(0, ratio) * CAPACITY)));
}

/** Target jumlah penumpang pratinjau untuk fase sekarang. */
export function previewTarget(ratio: number, phase: JourneyPhase, current: number): number {
  const want = occupancyToCount(ratio);
  if (phase === "DWELL") return want;
  return Math.abs(want - current) > PREVIEW_SYNC_GAP ? want : current;
}

export class CabinPreviewSim {
  crowd = new Crowd();
  /** Waktu simulasi (dtk) untuk goyangan. */
  t = 0;
  private wanderAcc = 0;
  private lastLean = "";

  constructor(ratio: number) {
    this.crowd.fillInstant(occupancyToCount(ratio));
  }

  /** Penumpang di dalam kabin (yang terlihat kamera). */
  inside(): number {
    return this.crowd.insideCount();
  }

  step(dt: number, ratio: number, phase: JourneyPhase) {
    this.t += dt;
    const target = previewTarget(ratio, phase, this.crowd.target);
    if (target !== this.crowd.target) this.crowd.setTarget(target);
    this.crowd.update(dt);
    // Kereta berjalan: sesekali satu penumpang berdiri bergeser sedikit.
    if (phase === "RUNNING" || phase === "DEPARTING") {
      this.wanderAcc += dt;
      if (this.wanderAcc > 1.6) {
        this.wanderAcc = 0;
        const standers = this.crowd.agents.filter((a) => a.state === "idle" && a.slot >= 0 && a.path.length === 0);
        if (standers.length > 0) {
          const a = standers[Math.floor(hash(this.t * 13.1) * standers.length)];
          const s = STANDING_SLOTS[a.slot];
          a.path = [{ x: s.x + (hash(this.t * 7.7) - 0.5) * 0.3, z: Math.max(-HALF_W + 0.25, Math.min(HALF_W - 0.25, s.z + (hash(this.t * 3.3) - 0.5) * 0.2)) }];
        }
      }
    }
  }

  /**
   * Saran aktif: sebagian penumpang berdiri berjalan ke arah sambungan menuju
   * gerbong tujuan. Tetap di dalam kabin (visual saja), jadi jumlah tidak berubah.
   */
  leanToward(dir: 1 | -1, key: string, k = 4) {
    if (key === this.lastLean) return 0;
    this.lastLean = key;
    const movers = this.crowd.agents
      .filter((a) => a.state === "idle" && a.slot >= 0 && a.path.length === 0)
      .sort((a, b) => dir * (b.x - a.x))
      .slice(0, k);
    movers.forEach((a, i) => {
      a.path = [
        { x: a.x + dir * 0.4, z: a.z * 0.5 },
        { x: dir * (HALF_L - 0.6 - i * 0.35), z: (i % 2 ? 1 : -1) * 0.25 },
      ];
    });
    return movers.length;
  }
}

/** Untuk tes: apakah titik (x) ada di bukaan pintu (atau sambungan ujung gerbong). */
export function isDoorX(x: number): boolean {
  return Math.abs(x - nearestDoor(x)) <= CABIN.doorWidth / 2 + 0.05;
}
export const GANGWAY_X = HALF_L;
