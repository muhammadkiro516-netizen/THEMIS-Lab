import { LOCK_DENSITY, LOCK_FREE_FLOOR } from "@/lib/constants";
import { CABIN, CAMERAS, CAM_PRESET, HALF_L, HALF_W, isStandingFloor, type CamSpec } from "@/cabin/layout";

/**
 * Pipeline visi THEMIS versi browser.
 *
 *   1. Bingkai fisheye (dirender dari kamera plafon digital twin)
 *   2. Model lensa: tiap piksel → sinar → titik di bidang lantai (equidistant)
 *   3. Segmentasi lantai: bandingkan dengan bingkai acuan gerbong kosong
 *      (background model). Piksel lantai yang berubah = lantai tertutup.
 *   4. Fusi 4 kamera: tiap kamera hanya menghitung zonanya, piksel diberi
 *      bobot luas lantai sesungguhnya (piksel tepi lensa mewakili lantai lebih luas)
 *   5. Okupansi = lantai tertutup ÷ lantai terbaca, lalu dipetakan lewat
 *      kurva kalibrasi ke skala engine (200 penumpang = 100%)
 *
 * Semua angka di sini dihitung dari piksel gambar — bukan dibaca dari
 * jumlah agen. Di produksi, langkah 3 diganti model YOLOv8-seg.
 */

export const FISH_SIZE = 224;
export const THETA_MAX = Math.PI / 2; // lensa 180°
export const CELL = 0.25;
export const GX = Math.round(CABIN.length / CELL); // 78
export const GZ = Math.ceil(CABIN.width / CELL); // 12
export const RX = 390; // citra lantai diluruskan, 5 cm / piksel
export const RZ = 56;

export const MASK_NONFLOOR = 0;
export const MASK_FREE = 1;
export const MASK_OCC = 2;
export const MASK_UNREAD = 3;

export interface CamCalib {
  floor: Uint8Array;
  weight: Float32Array;
  cell: Int32Array;
  totalWeight: number;
}

const DOWN: Pick<CamSpec, "F" | "A" | "B" | "thetaMax"> = { F: [0, -1, 0], A: [1, 0, 0], B: [0, 0, 1], thetaMax: THETA_MAX };

/** Arah sinar (dunia) untuk koordinat lensa (u,v) ∈ [−1,1] — sama persis dengan shader. */
export function lensDir(u: number, v: number, cam: Pick<CamSpec, "F" | "A" | "B" | "thetaMax"> = DOWN): [number, number, number] | null {
  const r = Math.hypot(u, v);
  if (r > 1) return null;
  const th = r * cam.thetaMax;
  const ph = Math.atan2(v, u);
  const a = Math.sin(th) * Math.cos(ph);
  const f = Math.cos(th);
  const b = Math.sin(th) * Math.sin(ph);
  return [0, 1, 2].map((k) => a * cam.A[k] + f * cam.F[k] + b * cam.B[k]) as [number, number, number];
}

/** Proyeksi balik: titik lantai (x,z) → koordinat lensa (u,v) kamera cam. */
export function floorToLens(cam: CamSpec, x: number, z: number): [number, number] {
  const d = [x - cam.position[0], -cam.position[1], z - cam.position[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  const dot = (v: number[]) => (d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / len;
  const th = Math.acos(Math.max(-1, Math.min(1, dot(cam.F))));
  const ph = Math.atan2(dot(cam.B), dot(cam.A));
  const r = th / cam.thetaMax;
  return [r * Math.cos(ph), r * Math.sin(ph)];
}

function buildCalib(camIndex: number): CamCalib {
  const S = FISH_SIZE;
  const cam = CAMERAS[camIndex];
  const floor = new Uint8Array(S * S);
  const weight = new Float32Array(S * S);
  const cell = new Int32Array(S * S).fill(-1);
  let total = 0;
  for (let row = 0; row < S; row++) {
    for (let col = 0; col < S; col++) {
      const u = ((col + 0.5) / S) * 2 - 1;
      const v = ((row + 0.5) / S) * 2 - 1;
      const d = lensDir(u, v, cam);
      if (!d || d[1] > -0.08) continue;
      const t = cam.position[1] / -d[1];
      const x = cam.position[0] + d[0] * t;
      const z = cam.position[2] + d[2] * t;
      if (x < cam.zone.x0 || x >= cam.zone.x1) continue;
      if (!isStandingFloor(x, z)) continue;
      const i = row * S + col;
      // Bobot luas lantai per piksel: sudut ruang piksel (∝ sinθ/θ) ÷ cos³ sudut sinar dari tegak.
      const th = Math.hypot(u, v) * cam.thetaMax;
      const c = -d[1];
      const w = Math.min(cam.wCap, (th > 1e-4 ? Math.sin(th) / th : 1) / (c * c * c));
      floor[i] = 1;
      weight[i] = w;
      const gx = Math.min(GX - 1, Math.max(0, Math.floor((x + HALF_L) / CELL)));
      const gz = Math.min(GZ - 1, Math.max(0, Math.floor((z + HALF_W) / CELL)));
      cell[i] = gz * GX + gx;
      total += w;
    }
  }
  return { floor, weight, cell, totalWeight: total };
}

/** Tabel kalibrasi lensa per kamera. Dihitung malas (di Web Worker visi;
 *  di utas utama hanya bila worker tidak tersedia). */
let calibCache: CamCalib[] | null = null;
let calibFor = "";
export function getCalib(): CamCalib[] {
  if (!calibCache || calibFor !== CAM_PRESET) {
    calibCache = CAMERAS.map((_, i) => buildCalib(i));
    calibFor = CAM_PRESET;
  }
  return calibCache;
}

/** Indeks piksel sumber untuk citra lantai yang diluruskan (RX × RZ). */
let rectCache: Int32Array | null = null;
let rectFor = "";
export function getRectSrc(): Int32Array {
  if (!rectCache || rectFor !== CAM_PRESET) {
    rectCache = buildRectSrc();
    rectFor = CAM_PRESET;
  }
  return rectCache;
}

function buildRectSrc(): Int32Array {
  const S = FISH_SIZE;
  const out = new Int32Array(RX * RZ).fill(-1);
  for (let j = 0; j < RZ; j++) {
    for (let i = 0; i < RX; i++) {
      const x = -HALF_L + ((i + 0.5) / RX) * CABIN.length;
      const z = -HALF_W + ((j + 0.5) / RZ) * CABIN.width;
      if (!isStandingFloor(x, z)) continue;
      const n = CAMERAS.length;
      const ci = Math.min(n - 1, Math.max(0, Math.floor((x + HALF_L) / (CABIN.length / n))));
      const [u, v] = floorToLens(CAMERAS[ci], x, z);
      const col = Math.min(S - 1, Math.max(0, Math.floor(((u + 1) / 2) * S)));
      const row = Math.min(S - 1, Math.max(0, Math.floor(((v + 1) / 2) * S)));
      out[j * RX + i] = ci * S * S + row * S + col;
    }
  }
  return out;
}

export interface CamResult {
  coverage: number; // lantai tertutup ÷ lantai terbaca (0..1)
  readable: number; // porsi lantai yang terbaca (0..1)
  meanLuma: number;
  confidence: number;
  floorPixels: number;
  occPixels: number;
  ms: number;
}

const luma = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/** Ambang derau sensor: 2 deviasi di atas amplitudo derau bingkai. */
export function diffThreshold(noiseAmp: number) {
  return Math.max(0.045, noiseAmp * 1.3);
}

/**
 * Proses satu bingkai kamera. Mengisi `mask` (per piksel) dan akumulator
 * sel lantai `cellOcc`/`cellRead` (dibagi rata antar kamera, tidak tumpang tindih).
 */
export function processFrame(
  camIndex: number,
  frame: Uint8Array,
  ref: Uint8Array,
  mask: Uint8Array,
  cellOcc: Float32Array,
  cellRead: Float32Array,
  cellUnread: Float32Array,
  noiseAmp: number,
): CamResult {
  const t0 = performance.now();
  const cal = getCalib()[camIndex];
  const thr = diffThreshold(noiseAmp);
  let wRead = 0;
  let wOcc = 0;
  let lumSum = 0;
  let lumW = 0;
  let floorPx = 0;
  let occPx = 0;
  const S2 = FISH_SIZE * FISH_SIZE;

  // Bersihkan sel milik kamera ini.
  for (let i = 0; i < S2; i++) {
    const c = cal.cell[i];
    if (c >= 0) {
      cellOcc[c] = 0;
      cellRead[c] = 0;
      cellUnread[c] = 0;
    }
  }

  for (let i = 0; i < S2; i++) {
    if (!cal.floor[i]) {
      mask[i] = MASK_NONFLOOR;
      continue;
    }
    floorPx++;
    const k = i * 4;
    const r = frame[k];
    const g = frame[k + 1];
    const b = frame[k + 2];
    const l = luma(r, g, b);
    const w = cal.weight[i];
    const c = cal.cell[i];
    if (l > 0.965 || l < 0.03) {
      mask[i] = MASK_UNREAD;
      cellUnread[c] += w;
      continue;
    }
    const lr = luma(ref[k], ref[k + 1], ref[k + 2]);
    // Silau: piksel jauh lebih terang dari acuan dan mendekati jenuh → tidak bisa dipercaya.
    if (l > 0.82 && l - lr > 0.22) {
      mask[i] = MASK_UNREAD;
      cellUnread[c] += w;
      continue;
    }
    const diff = (Math.abs(r - ref[k]) + Math.abs(g - ref[k + 1]) + Math.abs(b - ref[k + 2])) / 765;
    const rel = diff / Math.max(lr, 0.1);
    const occ = diff > thr && rel > 0.14;
    wRead += w;
    lumSum += l * w;
    lumW += w;
    cellRead[c] += w;
    if (occ) {
      wOcc += w;
      cellOcc[c] += w;
      occPx++;
      mask[i] = MASK_OCC;
    } else mask[i] = MASK_FREE;
  }

  // Pembersihan derau: piksel "tertutup" yang sendirian (tanpa tetangga) dianggap derau.
  const S = FISH_SIZE;
  for (let row = 1; row < S - 1; row++) {
    for (let col = 1; col < S - 1; col++) {
      const i = row * S + col;
      if (mask[i] !== MASK_OCC) continue;
      let n = 0;
      if (mask[i - 1] === MASK_OCC) n++;
      if (mask[i + 1] === MASK_OCC) n++;
      if (mask[i - S] === MASK_OCC) n++;
      if (mask[i + S] === MASK_OCC) n++;
      if (n === 0) {
        mask[i] = MASK_FREE;
        const w = cal.weight[i];
        wOcc -= w;
        cellOcc[cal.cell[i]] -= w;
        occPx--;
      }
    }
  }

  const readable = cal.totalWeight > 0 ? wRead / cal.totalWeight : 0;
  const meanLuma = lumW > 0 ? lumSum / lumW : 0;
  const light = clamp01((meanLuma - 0.05) / 0.2);
  const confidence = readable < 0.02 ? 0 : 0.97 * Math.pow(readable, 1.6) * (0.55 + 0.45 * light);
  return {
    coverage: wRead > 0 ? wOcc / wRead : 0,
    readable,
    meanLuma,
    confidence,
    floorPixels: floorPx,
    occPixels: occPx,
    ms: performance.now() - t0,
  };
}

/**
 * Kurva kalibrasi lantai tertutup → okupansi engine.
 * Diukur dari digital twin: 0…260 penumpang, 4 kamera, kondisi siang.
 * Kamera plafon melihat badan dari atas miring, jadi satu orang menutup
 * lantai lebih luas dari jejak kakinya — kurva ini mengoreksinya.
 * (Titik: [lantai tertutup, okupansi])
 */
export const CALIBRATION: [number, number][] = [
  [0, 0],
  [0.021, 0.05],
  [0.04, 0.1],
  [0.081, 0.2],
  [0.205, 0.3],
  [0.465, 0.4],
  [0.627, 0.5],
  [0.752, 0.6],
  [0.862, 0.7],
  [0.89, 0.85],
  [0.905, 1.0],
  [0.925, 1.2],
  [1, 1.3],
];

/**
 * Di atas ±86% lantai tertutup, kamera plafon "jenuh": hampir semua lantai
 * sudah tertutup, sehingga 160 dan 240 orang tampak serupa. Kelas Padat
 * tetap pasti; yang dilaporkan adalah batas bawah (≥75%), bukan angka palsu.
 */
export const SATURATION_COVERAGE = 0.87;
/** Batas bawah okupansi yang masih pasti saat kamera jenuh. */
export const SATURATION_FLOOR = 0.75;

/**
 * Pengaman saturasi. Kamera plafon MEREMEHKAN gerbong yang sangat padat
 * (lihat docs/GENERALIZATION.md), jadi gerbong dikunci minimal Padat (≥75%)
 * dan tidak pernah direkomendasikan bila:
 *   - lantai bebas yang terlihat di zona kamera terpadat < minFreeFloor, ATAU
 *   - kepadatan terukur ≥ maxDensity.
 * Ambang dipilih HANYA dari seed kalibrasi 0–199 (scripts/gen-guard.mjs):
 * syarat nol rekomendasi berbahaya untuk gerbong ≥100%, lalu F1 status tertinggi.
 * Seed uji (10000+) tidak dipakai untuk memilih ambang.
 */
export interface SatGuard {
  minFreeFloor: number;
  maxDensity: number;
}
/** Dipilih oleh scripts/gen-guard.mjs dari 32 gerbong ≥100% di seed kalibrasi 0–199 (lihat guard_selection.json). */
export const SAT_GUARD: SatGuard = { minFreeFloor: LOCK_FREE_FLOOR, maxDensity: LOCK_DENSITY };

/** Lantai bebas terlihat di zona kamera terpadat (kamera yakin saja); 1 bila tidak ada. */
export function zoneFreeFloor(camCoverage: number[], camConfidence: number[]): number {
  let m = 1;
  for (let i = 0; i < camCoverage.length; i++) if (camConfidence[i] >= 0.5) m = Math.min(m, 1 - camCoverage[i]);
  return m;
}

export function satGuardTrips(freeFloor: number, measured: number, g: SatGuard = SAT_GUARD): boolean {
  return freeFloor < g.minFreeFloor || measured >= g.maxDensity;
}

export function calibrate(coverage: number): number {
  const c = clamp01(coverage);
  for (let i = 1; i < CALIBRATION.length; i++) {
    const [x0, y0] = CALIBRATION[i - 1];
    const [x1, y1] = CALIBRATION[i];
    if (c <= x1) return y0 + ((c - x0) / Math.max(1e-6, x1 - x0)) * (y1 - y0);
  }
  return CALIBRATION[CALIBRATION.length - 1][1];
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}
