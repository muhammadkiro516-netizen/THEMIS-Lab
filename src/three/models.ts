import { pub } from "@/lib/base";
import type { DensityIndicator } from "@/types";
import { use } from "react";
import { useGLTF } from "@react-three/drei";
import { TOTAL_CARS } from "@/lib/constants";

/**
 * GLB train models exported from Blender (via the Unity/digital-twin
 * pipeline in themis-twin). Each file is ONE carriage with baked passengers:
 *
 *   train-low.glb     ~12 passengers  → GREEN  (Kosong)
 *   train-medium.glb  ~42 passengers  → YELLOW (Sedang)
 *   train-high.glb    ~132 passengers → RED    (Penuh)
 */
export const MODEL_URLS = {
  LOW: pub("models/train-low.glb.z"),
  MEDIUM: pub("models/train-medium.glb.z"),
  HIGH: pub("models/train-high.glb.z"),
} as const;

export type OccupancyVariant = "LOW" | "MEDIUM" | "HIGH";

/** Same thresholds as backend OccupancyEngine (0.4 / 0.7). */
export function variantFor(density: DensityIndicator): OccupancyVariant {
  if (density === "RED") return "HIGH";
  if (density === "YELLOW") return "MEDIUM";
  return "LOW";
}

export const MODEL_URL_BY_VARIANT: Record<OccupancyVariant, string> = {
  LOW: MODEL_URLS.LOW,
  MEDIUM: MODEL_URLS.MEDIUM,
  HIGH: MODEL_URLS.HIGH,
};

/** Blender export is ~22 m per car; scaled to fit the station diorama. */
export const MODEL_SCALE = 0.24;

export const CAR_STRIDE = 5.27 + 0.28;
export const TRAIN_LENGTH = 10 * CAR_STRIDE - 0.28;

/** Posisi X sebuah gerbong (carId 1-based) — sama dengan layout di Train.tsx. */
export function carX(carId: number): number {
  const total = TOTAL_CARS * CAR_STRIDE - (CAR_STRIDE - 5.27);
  const start = -total / 2 + 5.27 / 2;
  return start + (carId - 1) * CAR_STRIDE;
}

/** Model disimpan sebagai gzip (3,5 MB untuk ketiganya, bukan 13 MB) dan dibuka di browser. */
const opened = new Map<string, Promise<string>>();
export function openModel(url: string): Promise<string> {
  let p = opened.get(url);
  if (!p) {
    p = fetch(url).then(async (r) => {
      if (!r.ok) throw new Error(`${url}: ${r.status}`);
      const raw = await r.arrayBuffer();
      const b = new Uint8Array(raw, 0, 2);
      // Sebagian server sudah membukanya sendiri: periksa isinya, bukan namanya.
      const glb = b[0] === 0x1f && b[1] === 0x8b ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).blob() : new Blob([raw]);
      const local = URL.createObjectURL(glb);
      useGLTF.preload(local);
      return local;
    });
    p.catch(() => opened.delete(url));
    opened.set(url, p);
  }
  return p;
}
export const useModel = (url: string) => useGLTF(use(openModel(url)));

// Hanya varian awal yang dimuat saat start; yang lain menyusul di latar belakang.
void openModel(MODEL_URLS.LOW);

let prefetched = false;
export function prefetchVariants() {
  if (prefetched) return;
  prefetched = true;
  void openModel(MODEL_URLS.MEDIUM);
  void openModel(MODEL_URLS.HIGH);
}
