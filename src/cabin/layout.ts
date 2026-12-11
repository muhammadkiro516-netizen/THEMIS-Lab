/**
 * Geometri kabin satu gerbong KRL (seri JR 205, interior), satuan meter.
 *
 * Sumbu kabin-lokal:
 *   x = sepanjang gerbong (−L/2 … +L/2), arah gerbong berikutnya = +x
 *   y = tinggi dari lantai
 *   z = melintang (−W/2 sisi kiri … +W/2 sisi kanan)
 *
 * Angka dipilih agar luas lantai berdiri ≈ 42 m² — sama dengan
 * FLOOR_AREA_M2 di engine, sehingga okupansi kamera dan engine bicara
 * dalam satuan yang sama.
 */

export const CABIN = {
  length: 19.5,
  width: 2.8,
  height: 2.36,
  benchDepth: 0.46,
  benchHeight: 0.43,
  doorWidth: 1.3,
  /** Kamera fisheye di plafon, tepat di atas lorong. */
  camHeight: 2.3,
} as const;

export const HALF_L = CABIN.length / 2;
export const HALF_W = CABIN.width / 2;
/** Tepi dalam bangku (batas lorong berdiri). */
export const AISLE_HALF = HALF_W - CABIN.benchDepth;

/** 4 pintu per sisi, posisi pusat sepanjang x. */
export const DOOR_X = [-7.2, -2.4, 2.4, 7.2] as const;

/** Segmen bangku panjang per sisi (x0, x1) di antara pintu. */
export const BENCH_SEGMENTS: [number, number][] = (() => {
  const hw = CABIN.doorWidth / 2;
  const edges = [-HALF_L + 0.12, ...DOOR_X.flatMap((d) => [d - hw - 0.1, d + hw + 0.1]), HALF_L - 0.12];
  const segs: [number, number][] = [];
  for (let i = 0; i < edges.length; i += 2) segs.push([edges[i], edges[i + 1]]);
  return segs;
})();

export const SEAT_PITCH = 0.47;

export interface Seat {
  x: number;
  z: number;
  /** Arah hadap (yaw) — menghadap ke tengah lorong. */
  yaw: number;
  priority: boolean;
}

/** Kursi: diisi rata di setiap segmen bangku, dua sisi. Ujung gerbong = kursi prioritas. */
export const SEATS: Seat[] = (() => {
  const out: Seat[] = [];
  for (const side of [-1, 1]) {
    BENCH_SEGMENTS.forEach(([x0, x1], si) => {
      const n = Math.max(1, Math.floor((x1 - x0) / SEAT_PITCH));
      const step = (x1 - x0) / n;
      for (let k = 0; k < n; k++) {
        out.push({
          x: x0 + step * (k + 0.5),
          z: side * (HALF_W - CABIN.benchDepth * 0.55),
          yaw: side > 0 ? Math.PI : 0,
          priority: si === 0 || si === BENCH_SEGMENTS.length - 1,
        });
      }
    });
  }
  return out;
})();

/** Apakah titik lantai (x,z) adalah lantai berdiri (bukan di bawah bangku). */
export function isStandingFloor(x: number, z: number): boolean {
  if (Math.abs(x) > HALF_L - 0.05 || Math.abs(z) > HALF_W - 0.02) return false;
  if (Math.abs(z) <= AISLE_HALF) return true;
  // Ruang depan pintu: bangku terputus di sini.
  return DOOR_X.some((d) => Math.abs(x - d) <= CABIN.doorWidth / 2 + 0.08);
}

type V3 = [number, number, number];
export interface CamZone {
  id: number;
  x0: number;
  x1: number;
  cx: number;
}
/**
 * Satu kamera: posisi, zona lantai yang dihitungnya, dan model lensa equidistant
 * dengan sumbu optik F dan sumbu bingkai A (kanan) & B (bawah bingkai). Sudut θ dari F, r = θ / thetaMax.
 */
export interface CamSpec {
  id: number;
  position: V3;
  zone: CamZone;
  F: V3;
  A: V3;
  B: V3;
  thetaMax: number;
  /** Batas bobot luas per piksel (tepi lensa). */
  wCap: number;
}

export type CamPresetId = "themis4" | "cli125_2";
export const CAM_PRESET_LABEL: Record<CamPresetId, string> = {
  themis4: "Desain THEMIS · 4 fisheye",
  cli125_2: "Armada CLI-125 · 2 CCTV",
};
export const CAM_PRESET_NOTE: Record<CamPresetId, string> = {
  themis4: "4 kamera fisheye 180° di plafon, tepat di atas lorong, menghadap ke bawah",
  cli125_2: "2 kamera CCTV di ujung gerbong, sudut lebar ±110°, menghadap ke tengah gerbong",
};

const zonesOf = (n: number): CamZone[] =>
  Array.from({ length: n }, (_, i) => {
    const x0 = -HALF_L + (CABIN.length / n) * i;
    const x1 = x0 + CABIN.length / n;
    return { id: i + 1, x0, x1, cx: (x0 + x1) / 2 };
  });

/** Sudut sumbu optik CCTV ujung dari arah tegak-bawah (60° = 30° di bawah horizontal). */
export const CCTV_PITCH_DEG = 60;
/** Ketinggian CCTV ujung (pojok plafon). */
export const CCTV_HEIGHT = 2.25;

function buildCameras(id: CamPresetId): CamSpec[] {
  if (id === "cli125_2") {
    const b = (CCTV_PITCH_DEG * Math.PI) / 180;
    return zonesOf(2).map((z, i) => {
      const dir = i === 0 ? 1 : -1; // CAM 1 di ujung −x menghadap +x, CAM 2 sebaliknya
      const x = dir === 1 ? -HALF_L + 0.25 : HALF_L - 0.25;
      return {
        id: z.id,
        position: [x, CCTV_HEIGHT, 0] as V3,
        zone: z,
        F: [dir * Math.sin(b), -Math.cos(b), 0] as V3,
        // Rotasi sumbu bawah (0,−1,0) dan (1,0,0) terhadap sumbu z sebesar dir·β.
        A: [Math.cos(b), dir * Math.sin(b), 0] as V3,
        B: [0, 0, 1] as V3,
        thetaMax: (55 * Math.PI) / 180,
        wCap: 60,
      };
    });
  }
  return zonesOf(4).map((z) => ({
    id: z.id,
    position: [z.cx, CABIN.camHeight, 0] as V3,
    zone: z,
    F: [0, -1, 0] as V3,
    A: [1, 0, 0] as V3,
    B: [0, 0, 1] as V3,
    thetaMax: Math.PI / 2,
    wCap: 14,
  }));
}

/** Preset kamera aktif. Bawaan: desain THEMIS 4 fisheye. Binding hidup: ganti lewat setCameraPreset. */
export let CAM_PRESET: CamPresetId = "themis4";
export let CAMERAS: CamSpec[] = buildCameras("themis4");
export let CAMERA_ZONES: CamZone[] = CAMERAS.map((c) => c.zone);

export function setCameraPreset(id: CamPresetId): void {
  if (id === CAM_PRESET) return;
  CAM_PRESET = id;
  CAMERAS = buildCameras(id);
  CAMERA_ZONES = CAMERAS.map((c) => c.zone);
}

/**
 * Titik berdiri (slot) — kisi heksagonal rapat di lantai berdiri,
 * diurutkan dengan prioritas "dekat pintu dulu" agar pola penumpukan
 * mirip kenyataan: penumpang berdiri dekat pintu, baru masuk ke tengah.
 */
export interface Slot {
  x: number;
  z: number;
  rank: number;
}

export const STANDING_SLOTS: Slot[] = (() => {
  const out: Slot[] = [];
  const dx = 0.44;
  const dz = 0.4;
  let row = 0;
  for (let z = -HALF_W + 0.22; z <= HALF_W - 0.22; z += dz, row++) {
    const off = row % 2 ? dx / 2 : 0;
    for (let x = -HALF_L + 0.3 + off; x <= HALF_L - 0.3; x += dx) {
      if (!isStandingFloor(x, z)) continue;
      // Jangan terlalu mepet bangku (lutut orang duduk).
      const nearBench = Math.abs(z) > AISLE_HALF - 0.18 && Math.abs(z) <= AISLE_HALF;
      const doorDist = Math.min(...DOOR_X.map((d) => Math.abs(x - d)));
      const rank = doorDist * 0.55 + Math.abs(z) * 0.3 + (nearBench ? 1.2 : 0) + hash(x * 13.1 + z * 7.7) * 1.6;
      out.push({ x, z, rank });
    }
  }
  out.sort((a, b) => a.rank - b.rank);
  return out;
})();

/** Bilangan semu-acak deterministik 0..1. */
export function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Kapasitas acuan engine (100% okupansi). */
export const CAPACITY = 200;
/** Batas atas slider — gerbong bisa "lebih dari penuh" di jam sibuk. */
export const MAX_PASSENGERS = Math.min(SEATS.length + STANDING_SLOTS.length, 260);
