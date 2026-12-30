import { setCameraPreset, type CamPresetId } from "@/cabin/layout";
import { create } from "zustand";
import { FISH_SIZE, GX, GZ, type CamResult } from "@/cabin/vision";

export type Lighting = "day" | "night" | "glare" | "blocked" | "blackout";
export type FeedLayer = "scan" | "raw" | "mask" | "track";
export type CrowdMode = "follow" | "manual";

export const LIGHTING_META: Record<Lighting, { label: string; hint: string }> = {
  day: { label: "Siang", hint: "Lampu kabin + cahaya jendela" },
  night: { label: "Malam", hint: "Cahaya redup, derau sensor naik" },
  glare: { label: "Silau", hint: "Matahari memantul ke lensa" },
  blocked: { label: "CAM 2 terhalang", hint: "Lensa tertutup tangan / stiker" },
  blackout: { label: "Listrik padam", hint: "Kabin gelap, kamera buta" },
};

export interface HistorySample {
  t: number;
  measured: number;
  truth: number;
  conf: number;
}

export interface LabStats {
  measured: number; // okupansi hasil kamera (skala engine, 0..1.3)
  coverage: number; // lantai tertutup (0..1)
  confidence: number;
  truth: number; // penumpang di kabin ÷ 200
  inside: number;
  perCam: CamResult[];
  captureMs: number;
  processMs: number;
  fps: number;
  boarded: number;
  alighted: number;
  transferred: number;
  /** Penumpang yang masih berjalan ke gerbong tujuan. */
  transferring: number;
  usable: boolean;
  saturated: boolean;
  /** Dikunci oleh pengaman saturasi (bukan jenuh ≥87% biasa). */
  guarded: boolean;
  /** Fusi beban (simulasi): beban terbaca dalam persen; null bila sakelar mati. */
  load: number | null;
  /** Dikunci karena beban ≥ ambang fusi. */
  fused: boolean;
}

interface CabinLabState {
  open: boolean;
  carId: number;
  mode: CrowdMode;
  manualCount: number;
  lighting: Lighting;
  activeCam: number;
  layer: FeedLayer;
  showHeat: boolean;
  stats: LabStats | null;
  history: HistorySample[];
  transferReq: { k: number; dir: 1 | -1; toCarId: number; nonce: number } | null;
  resetNonce: number;
  /** Sakelar "Fusi beban (simulasi)" — bawaan MATI. */
  fusion: boolean;
  toggleFusion: () => void;
  /** Preset kamera (bawaan: desain THEMIS 4 fisheye). */
  camPreset: CamPresetId;
  setCamPreset: (id: CamPresetId) => void;

  openLab: (carId: number) => void;
  close: () => void;
  setCar: (carId: number) => void;
  setMode: (m: CrowdMode) => void;
  setManualCount: (n: number) => void;
  setLighting: (l: Lighting) => void;
  setActiveCam: (i: number) => void;
  setLayer: (l: FeedLayer) => void;
  toggleHeat: () => void;
  publish: (s: LabStats) => void;
  requestTransfer: (k: number, dir: 1 | -1, toCarId: number) => void;
  reset: () => void;
}

export const useCabinLab = create<CabinLabState>((set, get) => ({
  open: false,
  carId: 1,
  mode: "follow",
  manualCount: 0,
  lighting: "day",
  activeCam: 0,
  layer: "scan",
  showHeat: true,
  stats: null,
  history: [],
  transferReq: null,
  resetNonce: 0,
  fusion: false,
  toggleFusion: () => set({ fusion: !get().fusion }),
  camPreset: "themis4",
  setCamPreset: (camPreset) => {
    setCameraPreset(camPreset);
    set({ camPreset, activeCam: 0, stats: null, history: [] });
  },

  openLab: (carId) =>
    set({ open: true, carId, mode: "follow", lighting: "day", stats: null, history: [], activeCam: 0, transferReq: null }),
  close: () => set({ open: false, stats: null, history: [] }),
  setCar: (carId) => set({ carId, mode: "follow", stats: null, history: [], transferReq: null }),
  setMode: (mode) => set({ mode }),
  setManualCount: (manualCount) => set({ manualCount, mode: "manual" }),
  setLighting: (lighting) => set({ lighting }),
  setActiveCam: (activeCam) => set({ activeCam }),
  setLayer: (layer) => set({ layer }),
  toggleHeat: () => set({ showHeat: !get().showHeat }),
  publish: (stats) => {
    const now = performance.now();
    labPerf.captureMs = stats.captureMs;
    labPerf.processMs = stats.processMs;
    labPerf.at = Date.now();
    const h = get().history;
    const last = h[h.length - 1];
    const history =
      !last || now - last.t > 500
        ? [...h, { t: now, measured: stats.measured, truth: stats.truth, conf: stats.confidence }].slice(-120)
        : h;
    set({ stats, history });
  },
  requestTransfer: (k, dir, toCarId) => set({ transferReq: { k, dir, toCarId, nonce: Date.now() } }),
  reset: () => set({ resetNonce: Date.now(), mode: "follow", lighting: "day", history: [] }),
}));

/**
 * Bus data visi (di luar React agar tidak memicu render tiap bingkai).
 * Kanvas umpan kamera membaca langsung dari sini via requestAnimationFrame.
 */
const S2 = FISH_SIZE * FISH_SIZE;
export const visionBus = {
  // Buffer bingkai/mask bisa ditukar (dari worker), jadi bertipe Uint8Array umum.
  frames: [0, 1, 2, 3].map(() => new Uint8Array(S2 * 4)) as Uint8Array[],
  refs: [0, 1, 2, 3].map(() => new Uint8Array(S2 * 4)) as Uint8Array[],
  masks: [0, 1, 2, 3].map(() => new Uint8Array(S2)) as Uint8Array[],
  frameAt: [0, 0, 0, 0],
  cellOcc: new Float32Array(GX * GZ),
  cellRead: new Float32Array(GX * GZ),
  cellUnread: new Float32Array(GX * GZ),
  version: 0,
  hasRef: false,
};

/** Angka kinerja terakhir pipeline visi (untuk panel Sistem dasbor). */
export const labPerf = { captureMs: 0, processMs: 0, at: 0 };
